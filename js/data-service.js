/**
 * Capa de Servicio de Datos Desacoplada — Lotes de Autos Seminuevos (window.DealerDataService)
 * Gestiona la configuración del lote (window.dealerConfig + localStorage aislado por SCOPE_ID),
 * cálculos financieros de amortización automotriz, el motor de disponibilidad de horarios/citas
 * de prueba de manejo y los generadores de enlaces de WhatsApp.
 */
(function () {
    const getScopeId = () => {
        try {
            const rawPath = (window.location.pathname || '')
                .replace(/\/(index|admin)(\.html)?\/?$/i, '')
                .replace(/\/+$/, '')
                .replace(/[^a-zA-Z0-9_-]/g, '_')
                .replace(/_+/g, '_')
                .replace(/^_+|_+$/g, '');
            return rawPath || 'root';
        } catch (_) {
            return 'default';
        }
    };

    const SCOPE_ID = getScopeId();
    const STORAGE_KEY = `auto_dealer_config_v2_${SCOPE_ID}`;
    const APPOINTMENTS_STORAGE_KEY = `auto_dealer_appointments_v2_${SCOPE_ID}`;
    const SEEDED_FLAG_KEY = `auto_dealer_appointments_seeded_v2_${SCOPE_ID}`;
    const AUTH_SESSION_KEY = `auto_dealer_admin_unlocked_v2_${SCOPE_ID}`;

    const DEFAULT_SCHEDULE = {
        slotDurationMinutes: 60,
        leadTimeMinutes: 30,
        days: {
            1: { enabled: true, start: '09:00', end: '19:00', breakStart: '', breakEnd: '' },
            2: { enabled: true, start: '09:00', end: '19:00', breakStart: '', breakEnd: '' },
            3: { enabled: true, start: '09:00', end: '19:00', breakStart: '', breakEnd: '' },
            4: { enabled: true, start: '09:00', end: '19:00', breakStart: '', breakEnd: '' },
            5: { enabled: true, start: '09:00', end: '19:00', breakStart: '', breakEnd: '' },
            6: { enabled: true, start: '09:30', end: '17:30', breakStart: '', breakEnd: '' },
            0: { enabled: true, start: '10:00', end: '15:00', breakStart: '', breakEnd: '' }
        },
        blockedDates: [],
        blockedSlots: {}
    };

    const DEFAULT_FINANCING = {
        minDownPaymentPercent: 20,
        maxDownPaymentPercent: 70,
        defaultDownPaymentPercent: 30,
        annualInterestRate: 14.99,
        availableTerms: [12, 24, 36, 48, 60],
        defaultTermMonths: 48,
        partnerBanks: 'BBVA, Scotiabank, Banorte y Santander',
        legalDisclaimer:
            'Cálculo orientativo sujeto a aprobación de crédito y perfil crediticio. No incluye seguro ni comisión por apertura.',
        requirements: [
            'Identificación oficial vigente (INE o Pasaporte)',
            'Comprobante de domicilio reciente',
            'Comprobantes de ingresos de los últimos 3 meses',
            'Solicitud firmada y revisión de historial crediticio'
        ]
    };

    const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

    const isPlainObject = (val) =>
        Object.prototype.toString.call(val) === '[object Object]';

    const deepMerge = (base, override) => {
        if (!isPlainObject(base)) return override !== undefined ? deepClone(override) : base;
        const result = deepClone(base);
        if (!isPlainObject(override)) return result;

        Object.keys(override).forEach((key) => {
            const overVal = override[key];
            if (Array.isArray(overVal)) {
                result[key] = deepClone(overVal);
            } else if (isPlainObject(overVal) && isPlainObject(result[key])) {
                result[key] = deepMerge(result[key], overVal);
            } else if (overVal !== undefined) {
                result[key] = overVal;
            }
        });
        return result;
    };

    // ==========================================
    // PLAIN DATE & TIME HELPERS (Temporal + Local Fallback)
    // ==========================================
    const pad2 = (n) => String(n).padStart(2, '0');

    const getTodayDateStr = () => {
        if (typeof Temporal !== 'undefined' && Temporal.Now) {
            return Temporal.Now.plainDateISO().toString();
        }
        const now = new Date();
        return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    };

    const getCurrentMinutesOfDay = () => {
        if (typeof Temporal !== 'undefined' && Temporal.Now) {
            const t = Temporal.Now.plainTimeISO();
            return t.hour * 60 + t.minute;
        }
        const now = new Date();
        return now.getHours() * 60 + now.getMinutes();
    };

    const parsePlainDate = (dateStr) => {
        const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) {
            const fallback = getTodayDateStr().split('-').map(Number);
            return { year: fallback[0], month: fallback[1], day: fallback[2] };
        }
        return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
    };

    const formatPlainDate = ({ year, month, day }) =>
        `${year}-${pad2(month)}-${pad2(day)}`;

    const addDaysToDateStr = (dateStr, deltaDays) => {
        if (typeof Temporal !== 'undefined' && Temporal.PlainDate) {
            return Temporal.PlainDate.from(dateStr).add({ days: deltaDays }).toString();
        }
        const { year, month, day } = parsePlainDate(dateStr);
        const dt = new Date(year, month - 1, day + deltaDays, 12, 0, 0);
        return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
    };

    const addMonthsToYearMonth = (year, month, deltaMonths) => {
        if (typeof Temporal !== 'undefined' && Temporal.PlainYearMonth) {
            const ym = Temporal.PlainYearMonth.from({ year, month, calendar: 'iso8601' }).add({ months: deltaMonths });
            return { year: ym.year, month: ym.month };
        }
        const dt = new Date(year, month - 1 + deltaMonths, 1, 12, 0, 0);
        return { year: dt.getFullYear(), month: dt.getMonth() + 1 };
    };

    const getDaysInMonth = (year, month) => {
        if (typeof Temporal !== 'undefined' && Temporal.PlainYearMonth) {
            return Temporal.PlainYearMonth.from({ year, month, calendar: 'iso8601' }).daysInMonth;
        }
        return new Date(year, month, 0).getDate();
    };

    // 0 = Sunday ... 6 = Saturday
    const getDayOfWeek = (dateStr) => {
        if (typeof Temporal !== 'undefined' && Temporal.PlainDate) {
            const dow = Temporal.PlainDate.from(dateStr).dayOfWeek; // 1=Mon..7=Sun
            return dow === 7 ? 0 : dow;
        }
        const { year, month, day } = parsePlainDate(dateStr);
        return new Date(year, month - 1, day, 12, 0, 0).getDay();
    };

    const DAYS_ES_LONG = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const DAYS_ES_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const MONTHS_ES_LONG = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    const MONTHS_ES_SHORT = [
        'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
        'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
    ];

    const formatHumanDateEs = (dateStr, short = false) => {
        if (!dateStr) return '';
        const { year, month, day } = parsePlainDate(dateStr);
        const dow = getDayOfWeek(dateStr);
        if (short) {
            return `${DAYS_ES_SHORT[dow]} ${day} ${MONTHS_ES_SHORT[month - 1]}`;
        }
        return `${DAYS_ES_LONG[dow]} ${day} de ${MONTHS_ES_LONG[month - 1]} de ${year}`;
    };

    const timeToMinutes = (timeStr) => {
        const m = String(timeStr || '').match(/^(\d{1,2}):(\d{2})$/);
        if (!m) return null;
        return Number(m[1]) * 60 + Number(m[2]);
    };

    const minutesToTime = (totalMins) => {
        const h = Math.floor(totalMins / 60);
        const m = totalMins % 60;
        return `${pad2(h)}:${pad2(m)}`;
    };

    const formatTime12h = (timeStr) => {
        const mins = timeToMinutes(timeStr);
        if (mins === null) return timeStr || '';
        const h24 = Math.floor(mins / 60);
        const m = mins % 60;
        const suffix = h24 >= 12 ? 'PM' : 'AM';
        const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
        return `${pad2(h12)}:${pad2(m)} ${suffix}`;
    };

    // ==========================================
    // CURRENCY, MILEAGE & FINANCING CALCULATIONS
    // ==========================================
    const formatCurrencyMXN = (amount) => {
        const num = Math.round(Number(amount) || 0);
        return '$' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    };

    const formatMileageKm = (mileage) => {
        if (mileage === null || mileage === undefined || mileage === '') {
            return 'Consultar km';
        }
        const num = Number(mileage);
        if (Number.isNaN(num)) return String(mileage);
        return `${Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')} km`;
    };

    const calculateFinancingQuote = (price, downPct = null, termMonths = null, financingConfig = null) => {
        const fin = { ...DEFAULT_FINANCING, ...(financingConfig || getConfig().financing || {}) };
        const cleanPrice = Math.max(0, Number(price) || 0);
        const pct = downPct !== null && downPct !== undefined
            ? Number(downPct)
            : Number(fin.defaultDownPaymentPercent) || 30;
        const terms = Array.isArray(fin.availableTerms) && fin.availableTerms.length > 0
            ? fin.availableTerms.map(Number).filter((n) => n > 0)
            : [12, 24, 36, 48, 60];
        const fallbackTerm = Number(fin.defaultTermMonths) || terms[terms.length - 2] || 48;
        const months = Math.max(1, Number(termMonths) || fallbackTerm);
        const annualRate = Math.max(0, Number(fin.annualInterestRate) || 14.99);

        const downPayment = Math.round((cleanPrice * pct) / 100);
        const amountToFinance = Math.max(0, cleanPrice - downPayment);
        const monthlyRate = annualRate / 100 / 12;

        let monthlyPayment = 0;
        if (amountToFinance > 0) {
            if (monthlyRate === 0) {
                monthlyPayment = Math.round(amountToFinance / months);
            } else {
                const factor = Math.pow(1 + monthlyRate, months);
                monthlyPayment = Math.round((amountToFinance * (monthlyRate * factor)) / (factor - 1));
            }
        }

        return {
            price: cleanPrice,
            downPaymentPercent: pct,
            downPayment,
            amountToFinance,
            termMonths: months,
            annualInterestRate: annualRate,
            monthlyPayment
        };
    };

    // ==========================================
    // WHATSAPP & PHONE NORMALIZATION
    // ==========================================
    const normalizeWaNumber = (raw) => {
        const digits = String(raw || '').replace(/[^0-9]/g, '');
        if (!digits) return '525554829100';
        if (digits.length === 10) return `52${digits}`;
        return digits;
    };

    const normalizeClientWaNumber = (rawPhone) => {
        const str = String(rawPhone || '').trim();
        const digits = str.replace(/[^0-9]/g, '');
        if (!digits) return '';
        if (str.startsWith('+')) return digits;
        if (digits.length === 10) return `52${digits}`;
        return digits;
    };

    const normalizeTelHref = (raw) => {
        const cleaned = String(raw || '').replace(/[^0-9+]/g, '');
        return cleaned ? `tel:${cleaned}` : 'tel:+525554829100';
    };

    const buildWaUrl = (whatsappRaw, message) => {
        const digits = normalizeWaNumber(whatsappRaw);
        const text = message ? `?text=${encodeURIComponent(message)}` : '';
        return `https://wa.me/${digits}${text}`;
    };

    const extractIframeSrc = (rawInput) => {
        const trimmed = String(rawInput || '').trim();
        if (!trimmed) return '';
        const match = trimmed.match(/src=["']([^"']+)["']/i);
        return match ? match[1] : trimmed;
    };

    // ==========================================
    // DEALER CONFIG CRUD (Brand stays untouched in config-v2.js)
    // ==========================================
    const normalizeVehicleRecord = (v, index = 0) => {
        const item = deepClone(v || {});
        if (!item.id) {
            const slug = `${item.make || 'auto'}-${item.model || 'seminuevo'}-${item.year || '2023'}-${index + 1}`
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '');
            item.id = slug || `veh-${index + 1}`;
        }
        item.price = Math.max(0, Number(item.price) || 0);
        item.year = Number(item.year) || new Date().getFullYear();
        item.mileage = item.mileage === null || item.mileage === '' ? 0 : Math.max(0, Number(item.mileage) || 0);
        if (!['available', 'reserved', 'sold'].includes(item.status)) {
            item.status = 'available';
        }
        if (!item.bodyType) item.bodyType = 'SUV';
        if (!item.transmission) item.transmission = 'Automática';
        if (!item.fuel) item.fuel = 'Gasolina';
        if (!item.image) {
            item.image = 'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1200&q=80';
        }
        if (!Array.isArray(item.gallery) || item.gallery.length === 0) {
            item.gallery = [item.image];
        } else if (!item.gallery.includes(item.image)) {
            item.gallery = [item.image, ...item.gallery];
        }
        item.specs = {
            factura: item.specs?.factura || 'Factura verificada',
            duenos: item.specs?.duenos || 'Documentación al corriente',
            garantia: item.specs?.garantia || 'Garantía mecánica por escrito',
            potencia: item.specs?.potencia || '',
            rines: item.specs?.rines || ''
        };
        item.features = Array.isArray(item.features) ? item.features.filter(Boolean) : [];
        return item;
    };

    const getDefaultConfig = () => {
        const base = deepClone(window.dealerConfig || {});
        if (!base.schedule) base.schedule = deepClone(DEFAULT_SCHEDULE);
        if (!base.financing) base.financing = deepClone(DEFAULT_FINANCING);
        if (!base.security) base.security = { pinEnabled: false, pin: '1234' };
        if (!Array.isArray(base.inventory)) base.inventory = [];
        base.inventory = base.inventory.map((v, idx) => normalizeVehicleRecord(v, idx));
        return base;
    };

    const hasCustomChanges = () => {
        try {
            return Boolean(window.localStorage.getItem(STORAGE_KEY));
        } catch (_) {
            return false;
        }
    };

    const getConfig = () => {
        const base = getDefaultConfig();
        try {
            const stored = window.localStorage.getItem(STORAGE_KEY);
            if (!stored) return base;
            const parsed = JSON.parse(stored);

            // Preserve agency-controlled brand identity from config-v2.js (theme + brand name/logos)
            if (parsed && parsed.theme) delete parsed.theme;
            if (parsed && parsed.info) {
                delete parsed.info.name;
                delete parsed.info.logo;
                delete parsed.info.logoWhite;
                delete parsed.info.logoSvg;
                delete parsed.info.logoSvgLight;
            }

            const merged = deepMerge(base, parsed);
            if (!merged.schedule) merged.schedule = deepClone(DEFAULT_SCHEDULE);
            if (!Array.isArray(merged.schedule.blockedDates)) merged.schedule.blockedDates = [];
            if (!isPlainObject(merged.schedule.blockedSlots)) merged.schedule.blockedSlots = {};
            if (!merged.financing) merged.financing = deepClone(DEFAULT_FINANCING);
            merged.inventory = (merged.inventory || []).map((v, idx) => normalizeVehicleRecord(v, idx));
            return merged;
        } catch (err) {
            console.warn('No se pudo leer localStorage, usando config-v2.js base:', err);
            return base;
        }
    };

    const saveConfig = (updatedConfig) => {
        try {
            const base = getDefaultConfig();
            const cleanCopy = deepClone(updatedConfig);

            // Always enforce original brand identity from config-v2.js
            cleanCopy.theme = deepClone(base.theme || {});
            if (cleanCopy.info && base.info) {
                cleanCopy.info.name = base.info.name;
                cleanCopy.info.logo = base.info.logo;
                cleanCopy.info.logoWhite = base.info.logoWhite;
                cleanCopy.info.logoSvg = base.info.logoSvg;
                cleanCopy.info.logoSvgLight = base.info.logoSvgLight;
            }

            if (cleanCopy.info && cleanCopy.info.whatsapp) {
                cleanCopy.info.whatsapp = normalizeWaNumber(cleanCopy.info.whatsapp);
            }
            if (cleanCopy.contact && cleanCopy.contact.mapIframeSrc) {
                cleanCopy.contact.mapIframeSrc = extractIframeSrc(cleanCopy.contact.mapIframeSrc);
            }
            if (Array.isArray(cleanCopy.inventory)) {
                cleanCopy.inventory = cleanCopy.inventory.map((v, idx) => normalizeVehicleRecord(v, idx));
            }

            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanCopy));
            window.dispatchEvent(new CustomEvent('dealerConfigUpdated', { detail: cleanCopy }));
            return true;
        } catch (err) {
            console.error('Error guardando configuración en localStorage:', err);
            return false;
        }
    };

    const resetConfig = () => {
        try {
            window.localStorage.removeItem(STORAGE_KEY);
            const defaults = getDefaultConfig();
            window.dispatchEvent(new CustomEvent('dealerConfigUpdated', { detail: defaults }));
            return defaults;
        } catch (err) {
            console.error('Error restaurando configuración:', err);
            return getDefaultConfig();
        }
    };

    const exportAsJsFile = (configObj) => {
        const target = configObj || getConfig();
        const jsonString = JSON.stringify(target, null, 4);
        return `const dealerConfig = ${jsonString};\n\nwindow.dealerConfig = dealerConfig;\n`;
    };

    // ==========================================
    // APPOINTMENTS & TEST DRIVE SCHEDULE ENGINE
    // ==========================================
    const findNextWorkingDay = (fromDateStr, offsetValidDays = 0, cfg = null) => {
        const activeCfg = cfg || getConfig();
        const schedule = activeCfg.schedule || DEFAULT_SCHEDULE;
        let cursor = fromDateStr;
        let found = 0;
        for (let i = 0; i < 30; i++) {
            const dow = getDayOfWeek(cursor);
            const dayRule = schedule.days?.[dow] || schedule.days?.[String(dow)];
            const isBlocked = (schedule.blockedDates || []).includes(cursor);
            if (dayRule && dayRule.enabled && !isBlocked) {
                if (found === offsetValidDays) return cursor;
                found++;
            }
            cursor = addDaysToDateStr(cursor, 1);
        }
        return fromDateStr;
    };

    const buildSeedAppointments = () => {
        const cfg = getConfig();
        const today = getTodayDateStr();
        const day1 = findNextWorkingDay(today, 0, cfg);
        const day2 = findNextWorkingDay(addDaysToDateStr(day1, 1), 0, cfg);
        const day3 = findNextWorkingDay(addDaysToDateStr(day2, 1), 0, cfg);

        const inv = cfg.inventory || [];
        const v0 = inv[0] || { id: 'v0', make: 'Mazda', model: 'CX-5', year: 2023, price: 519000 };
        const v1 = inv[1] || v0;
        const v2 = inv[2] || v0;
        const mainBranch = cfg.contact?.branches?.[0];

        return [
            {
                id: 'apt_demo_1',
                clientName: 'Ing. Mauricio Cárdenas',
                clientPhone: '+52 55 4821 9034',
                clientEmail: 'm.cardenas@ejemplo.mx',
                vehicleId: v1.id,
                vehicleTitle: `${v1.make} ${v1.model} ${v1.year}`,
                vehiclePrice: formatCurrencyMXN(v1.price),
                appointmentType: 'Prueba de Manejo',
                branchId: mainBranch?.id || '',
                branchName: mainBranch?.shortName || mainBranch?.name || '',
                date: day1,
                time: '11:00',
                status: 'confirmed',
                notes: 'Interesado en financiamiento a 48 meses con 30% de enganche.',
                source: 'demo',
                createdAt: `${today}T09:15:00`
            },
            {
                id: 'apt_demo_2',
                clientName: 'Lic. Valeria Castañeda',
                clientPhone: '+52 55 7193 2240',
                clientEmail: 'valeria.cast@ejemplo.mx',
                vehicleId: v0.id,
                vehicleTitle: `${v0.make} ${v0.model} ${v0.year}`,
                vehiclePrice: formatCurrencyMXN(v0.price),
                appointmentType: 'Prueba de Manejo + Toma a Cuenta',
                branchId: mainBranch?.id || '',
                branchName: mainBranch?.shortName || mainBranch?.name || '',
                date: day1,
                time: '16:00',
                status: 'pending',
                notes: 'Trae Mazda 3 2019 para avalúo de toma a cuenta.',
                source: 'demo',
                createdAt: `${today}T10:30:00`
            },
            {
                id: 'apt_demo_3',
                clientName: 'Arq. Rodrigo Téllez',
                clientPhone: '+52 55 3910 6582',
                clientEmail: '',
                vehicleId: v2.id,
                vehicleTitle: `${v2.make} ${v2.model} ${v2.year}`,
                vehiclePrice: formatCurrencyMXN(v2.price),
                appointmentType: 'Visita e Inspección Física',
                branchId: mainBranch?.id || '',
                branchName: mainBranch?.shortName || mainBranch?.name || '',
                date: day2,
                time: '12:00',
                status: 'confirmed',
                notes: 'Pago de contado, viene con su mecánico de confianza.',
                source: 'demo',
                createdAt: `${today}T11:45:00`
            },
            {
                id: 'apt_demo_4',
                clientName: 'Sofía Hernández Ruiz',
                clientPhone: '+52 55 6204 1178',
                clientEmail: '',
                vehicleId: v0.id,
                vehicleTitle: `${v0.make} ${v0.model} ${v0.year}`,
                vehiclePrice: formatCurrencyMXN(v0.price),
                appointmentType: 'Prueba de Manejo',
                branchId: mainBranch?.id || '',
                branchName: mainBranch?.shortName || mainBranch?.name || '',
                date: day3,
                time: '10:00',
                status: 'pending',
                notes: 'Agendada desde el formulario web.',
                source: 'demo',
                createdAt: `${today}T13:10:00`
            }
        ];
    };

    const getAppointments = () => {
        try {
            const raw = window.localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
            if (raw !== null) {
                const parsed = JSON.parse(raw);
                return Array.isArray(parsed) ? parsed : [];
            }
            if (!window.localStorage.getItem(SEEDED_FLAG_KEY)) {
                const seeded = buildSeedAppointments();
                window.localStorage.setItem(APPOINTMENTS_STORAGE_KEY, JSON.stringify(seeded));
                window.localStorage.setItem(SEEDED_FLAG_KEY, '1');
                return seeded;
            }
            return [];
        } catch (err) {
            console.warn('Error leyendo citas:', err);
            return [];
        }
    };

    const saveAppointments = (list) => {
        try {
            const clean = Array.isArray(list) ? deepClone(list) : [];
            clean.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
            window.localStorage.setItem(APPOINTMENTS_STORAGE_KEY, JSON.stringify(clean));
            window.localStorage.setItem(SEEDED_FLAG_KEY, '1');
            window.dispatchEvent(new CustomEvent('dealerAppointmentsUpdated', { detail: clean }));
            return true;
        } catch (err) {
            console.error('Error guardando citas:', err);
            return false;
        }
    };

    const hasDemoAppointments = () =>
        getAppointments().some((apt) => apt.source === 'demo');

    const clearDemoAppointments = () => {
        const remaining = getAppointments().filter((apt) => apt.source !== 'demo');
        saveAppointments(remaining);
        return remaining;
    };

    const getDaySlots = (dateStr, options = {}) => {
        const cfg = getConfig();
        const schedule = cfg.schedule || DEFAULT_SCHEDULE;
        const duration = Math.max(15, Number(schedule.slotDurationMinutes) || 60);
        const leadTime = options.ignoreLeadTime ? 0 : Math.max(0, Number(schedule.leadTimeMinutes) || 0);

        const todayStr = getTodayDateStr();
        const isPastDay = dateStr < todayStr;
        const isToday = dateStr === todayStr;
        const nowMins = getCurrentMinutesOfDay();

        const isBlockedDate = (schedule.blockedDates || []).includes(dateStr);
        const dow = getDayOfWeek(dateStr);
        const dayRule = schedule.days?.[dow] || schedule.days?.[String(dow)];

        if (!dayRule || !dayRule.enabled) {
            return { closed: true, reason: 'closed_day', slots: [] };
        }
        if (isBlockedDate) {
            return { closed: true, reason: 'blocked_date', slots: [] };
        }

        const startMins = timeToMinutes(dayRule.start);
        const endMins = timeToMinutes(dayRule.end);
        if (startMins === null || endMins === null || endMins <= startMins) {
            return { closed: true, reason: 'invalid_hours', slots: [] };
        }

        const breakStartMins = dayRule.breakStart ? timeToMinutes(dayRule.breakStart) : null;
        const breakEndMins = dayRule.breakEnd ? timeToMinutes(dayRule.breakEnd) : null;
        const hasBreak =
            breakStartMins !== null && breakEndMins !== null && breakEndMins > breakStartMins;

        const manualBlockedForDay = schedule.blockedSlots?.[dateStr] || [];
        const branchFilter = options.branchId || '';

        const activeAppointments = getAppointments().filter((apt) => {
            if (apt.date !== dateStr) return false;
            if (apt.status === 'cancelled') return false;
            if (options.excludeAppointmentId && apt.id === options.excludeAppointmentId) return false;
            if (branchFilter && apt.branchId && apt.branchId !== branchFilter) return false;
            return true;
        });

        const slots = [];
        for (let t = startMins; t + duration <= endMins; t += duration) {
            if (hasBreak && t < breakEndMins && t + duration > breakStartMins) {
                continue;
            }
            const timeStr = minutesToTime(t);
            const bookedApt = activeAppointments.find((a) => a.time === timeStr) || null;
            const isManuallyBlocked = manualBlockedForDay.includes(timeStr);
            const isPastSlot = isPastDay || (isToday && t < nowMins + leadTime);

            let status = 'available';
            if (bookedApt) {
                status = 'booked';
            } else if (isManuallyBlocked) {
                status = 'blocked';
            } else if (isPastSlot) {
                status = 'past';
            }

            slots.push({
                time: timeStr,
                label: formatTime12h(timeStr),
                status,
                available: status === 'available',
                appointment: bookedApt
            });
        }

        return {
            closed: false,
            reason: null,
            slots,
            availableCount: slots.filter((s) => s.available).length
        };
    };

    const findNextAvailableDate = (startDateStr = null, maxDays = 45, branchId = '') => {
        let cursor = startDateStr || getTodayDateStr();
        for (let i = 0; i < maxDays; i++) {
            const info = getDaySlots(cursor, { branchId });
            if (!info.closed && info.availableCount > 0) {
                return cursor;
            }
            cursor = addDaysToDateStr(cursor, 1);
        }
        return startDateStr || getTodayDateStr();
    };

    const createAppointment = (payload) => {
        const date = String(payload.date || '').trim();
        const time = String(payload.time || '').trim();
        if (!date || !time) {
            throw new Error('Selecciona una fecha y un horario válidos.');
        }

        const dayInfo = getDaySlots(date, {
            branchId: payload.branchId || '',
            ignoreLeadTime: payload.source === 'manual'
        });

        if (!payload.allowOverride) {
            if (dayInfo.closed) {
                throw new Error('El día seleccionado no tiene citas disponibles.');
            }
            const targetSlot = dayInfo.slots.find((s) => s.time === time);
            if (!targetSlot || !targetSlot.available) {
                throw new Error('Ese horario acaba de ocuparse o no está disponible. Elige otro.');
            }
        }

        const list = getAppointments();
        const newApt = {
            id: `apt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            clientName: String(payload.clientName || '').trim(),
            clientPhone: String(payload.clientPhone || '').trim(),
            clientEmail: String(payload.clientEmail || '').trim(),
            vehicleId: String(payload.vehicleId || '').trim(),
            vehicleTitle: String(payload.vehicleTitle || 'Ver unidades disponibles en piso').trim(),
            vehiclePrice: String(payload.vehiclePrice || '').trim(),
            appointmentType: String(payload.appointmentType || 'Prueba de Manejo').trim(),
            branchId: String(payload.branchId || '').trim(),
            branchName: String(payload.branchName || '').trim(),
            date,
            time,
            status: payload.status || 'pending',
            notes: String(payload.notes || '').trim(),
            source: payload.source || 'web',
            createdAt: new Date().toISOString()
        };

        list.push(newApt);
        saveAppointments(list);
        return newApt;
    };

    const updateAppointment = (id, patch) => {
        const list = getAppointments();
        const idx = list.findIndex((a) => a.id === id);
        if (idx === -1) throw new Error('Cita no encontrada.');

        const current = list[idx];
        const nextDate = patch.date !== undefined ? patch.date : current.date;
        const nextTime = patch.time !== undefined ? patch.time : current.time;
        const nextStatus = patch.status !== undefined ? patch.status : current.status;
        const nextBranchId = patch.branchId !== undefined ? patch.branchId : current.branchId;

        if (
            nextStatus !== 'cancelled' &&
            (nextDate !== current.date || nextTime !== current.time || current.status === 'cancelled')
        ) {
            const dayInfo = getDaySlots(nextDate, {
                branchId: nextBranchId,
                excludeAppointmentId: id,
                ignoreLeadTime: true
            });
            const colliding = dayInfo.slots.find((s) => s.time === nextTime && s.status === 'booked');
            if (colliding) {
                throw new Error(
                    `El horario ${formatTime12h(nextTime)} del ${formatHumanDateEs(nextDate, true)} ya está reservado para ${colliding.appointment.clientName}.`
                );
            }
        }

        list[idx] = { ...current, ...patch };
        saveAppointments(list);
        return list[idx];
    };

    const deleteAppointment = (id) => {
        const next = getAppointments().filter((a) => a.id !== id);
        saveAppointments(next);
        return true;
    };

    const toggleBlockedDate = (dateStr) => {
        const cfg = getConfig();
        if (!cfg.schedule) cfg.schedule = deepClone(DEFAULT_SCHEDULE);
        if (!Array.isArray(cfg.schedule.blockedDates)) cfg.schedule.blockedDates = [];
        const idx = cfg.schedule.blockedDates.indexOf(dateStr);
        let blocked = false;
        if (idx >= 0) {
            cfg.schedule.blockedDates.splice(idx, 1);
            blocked = false;
        } else {
            cfg.schedule.blockedDates.push(dateStr);
            blocked = true;
        }
        saveConfig(cfg);
        return blocked;
    };

    const toggleBlockedSlot = (dateStr, timeStr) => {
        const cfg = getConfig();
        if (!cfg.schedule) cfg.schedule = deepClone(DEFAULT_SCHEDULE);
        if (!isPlainObject(cfg.schedule.blockedSlots)) cfg.schedule.blockedSlots = {};
        const dayArr = Array.isArray(cfg.schedule.blockedSlots[dateStr])
            ? cfg.schedule.blockedSlots[dateStr]
            : [];
        const idx = dayArr.indexOf(timeStr);
        let blocked = false;
        if (idx >= 0) {
            dayArr.splice(idx, 1);
            blocked = false;
        } else {
            dayArr.push(timeStr);
            blocked = true;
        }
        if (dayArr.length === 0) {
            delete cfg.schedule.blockedSlots[dateStr];
        } else {
            cfg.schedule.blockedSlots[dateStr] = dayArr;
        }
        saveConfig(cfg);
        return blocked;
    };

    // ==========================================
    // WHATSAPP MESSAGE BUILDERS (DEALER & 1-CLICK TO CLIENT)
    // ==========================================
    const buildVehicleWhatsAppUrl = (vehicle, configObj = null, mode = 'inquiry') => {
        const cfg = configObj || getConfig();
        const dealerName = cfg.info?.name || 'Seminuevos';
        const targetWa = cfg.info?.whatsapp || '525554829100';
        const priceStr = formatCurrencyMXN(vehicle.price);
        const kmStr = formatMileageKm(vehicle.mileage);
        const quote = calculateFinancingQuote(vehicle.price, null, null, cfg.financing);

        const shareUrl = (() => {
            try {
                const u = new URL(window.location.href);
                u.searchParams.set('auto', vehicle.id);
                u.hash = '';
                return u.toString();
            } catch (_) {
                return '';
            }
        })();

        const actionIntro =
            mode === 'reserve'
                ? `Hola *${dealerName}*, me interesa *apartar / cotizar* esta unidad de su inventario:`
                : `Hola *${dealerName}*, solicito informes sobre este vehículo de su catálogo web:`;

        const lines = [
            actionIntro,
            '',
            `🚘 *Unidad:* ${vehicle.make} ${vehicle.model} ${vehicle.version || ''} (${vehicle.year})`.replace(/\s+/g, ' '),
            `💰 *Precio de contado:* ${priceStr} MXN`,
            `📊 *Mensualidad estimada:* Desde ${formatCurrencyMXN(quote.monthlyPayment)}/mes`,
            `🛣️ *Kilometraje:* ${kmStr}`,
            `⚙️ *Transmisión:* ${vehicle.transmission} · ${vehicle.fuel}`,
            shareUrl ? `🔗 *Ficha:* ${shareUrl}` : '',
            '',
            '¿Sigue disponible para verla en sucursal o iniciar trámite?'
        ].filter(Boolean);

        return buildWaUrl(targetWa, lines.join('\n'));
    };

    const buildFinancingWhatsAppUrl = (vehicle, quote, configObj = null) => {
        const cfg = configObj || getConfig();
        const dealerName = cfg.info?.name || 'Seminuevos';
        const targetWa = cfg.info?.whatsapp || '525554829100';

        const lines = [
            `Hola *${dealerName}*, quiero solicitar una *Pre-Aprobación de Crédito Automotriz* con esta corrida del simulador:`,
            '',
            `🚘 *Vehículo:* ${vehicle.make} ${vehicle.model} ${vehicle.version || ''} (${vehicle.year})`.replace(/\s+/g, ' '),
            `💵 *Precio unidad:* ${formatCurrencyMXN(quote.price)} MXN`,
            `💳 *Enganche (${quote.downPaymentPercent}%):* ${formatCurrencyMXN(quote.downPayment)} MXN`,
            `🏦 *Monto a financiar:* ${formatCurrencyMXN(quote.amountToFinance)} MXN`,
            `⏱️ *Plazo elegido:* ${quote.termMonths} meses`,
            `📊 *Mensualidad estimada:* ${formatCurrencyMXN(quote.monthlyPayment)} MXN/mes`,
            '',
            '¿Qué requisitos necesito enviar para pre-aprobar mi crédito?'
        ];

        return buildWaUrl(targetWa, lines.join('\n'));
    };

    const buildTradeInWhatsAppUrl = (tradeData, configObj = null) => {
        const cfg = configObj || getConfig();
        const dealerName = cfg.info?.name || 'Seminuevos';
        const targetWa = cfg.info?.whatsapp || '525554829100';

        const lines = [
            `Hola *${dealerName}*, quiero valuar mi auto para *${tradeData.intent || 'Venta o Toma a Cuenta'}*:`,
            '',
            `🚗 *Marca y Modelo:* ${tradeData.makeModel}`,
            `📅 *Año:* ${tradeData.year}`,
            `🛣️ *Kilometraje aprox.:* ${tradeData.mileage} km`,
            `📋 *Versión y Estado:* ${tradeData.condition}`,
            `👤 *Propietario:* ${tradeData.name}`,
            tradeData.phone ? `📞 *Teléfono:* ${tradeData.phone}` : '',
            '',
            '¿Me apoyan con una pre-valuación y horario para diagnóstico físico?'
        ].filter(Boolean);

        return buildWaUrl(targetWa, lines.join('\n'));
    };

    const buildDealerBookingWhatsAppUrl = (apt, configObj = null) => {
        const cfg = configObj || getConfig();
        const dealerName = cfg.info?.name || 'Seminuevos';
        const branches = cfg.contact?.branches || [];
        const branchObj = branches.find((b) => b.id === apt.branchId);
        const targetWa = branchObj?.whatsapp || cfg.info?.whatsapp || '525554829100';

        const pricePart = apt.vehiclePrice ? ` (${apt.vehiclePrice})` : '';
        const lines = [
            `Hola *${dealerName}*, acabo de agendar una cita en su calendario en línea:`,
            '',
            `📅 *Fecha:* ${formatHumanDateEs(apt.date)}`,
            `⏰ *Horario:* ${formatTime12h(apt.time)}`,
            `🔑 *Motivo:* ${apt.appointmentType || 'Prueba de Manejo'}`,
            `🚘 *Vehículo de interés:* ${apt.vehicleTitle}${pricePart}`,
            apt.branchName ? `📍 *Sucursal:* ${apt.branchName}` : '',
            `👤 *Cliente:* ${apt.clientName}`,
            `📞 *Teléfono:* ${apt.clientPhone}`,
            apt.notes ? `📝 *Notas:* ${apt.notes}` : '',
            '',
            'Quedo atento(a) a la confirmación de mi visita. ¡Gracias!'
        ].filter(Boolean);

        return buildWaUrl(targetWa, lines.join('\n'));
    };

    const buildClientWhatsAppUrl = (apt, templateType = 'confirm', configObj = null) => {
        const cfg = configObj || getConfig();
        const dealerName = cfg.info?.name || 'Seminuevos';
        const branches = cfg.contact?.branches || [];
        const branchObj = branches.find((b) => b.id === apt.branchId);
        const address = branchObj?.address || cfg.info?.address || '';
        const clientDigits = normalizeClientWaNumber(apt.clientPhone);
        const dateHuman = formatHumanDateEs(apt.date);
        const timeHuman = formatTime12h(apt.time);
        const pricePart = apt.vehiclePrice ? ` (${apt.vehiclePrice})` : '';

        let msg = '';
        if (templateType === 'reminder') {
            msg = [
                `Hola *${apt.clientName}*, te saludamos de *${dealerName}* 🚘.`,
                '',
                'Te recordamos tu cita programada para ver y probar tu próximo auto:',
                `📅 *Fecha:* ${dateHuman}`,
                `⏰ *Hora:* ${timeHuman}`,
                `🔑 *Tipo:* ${apt.appointmentType || 'Prueba de Manejo'}`,
                `🚘 *Unidad:* ${apt.vehicleTitle}${pricePart}`,
                address ? `📍 *Ubicación:* ${address}` : '',
                '',
                'Tendremos la unidad lista para ti. Respóndenos *"Confirmado"* o avísanos si deseas reprogramar.'
            ]
                .filter(Boolean)
                .join('\n');
        } else {
            msg = [
                `Hola *${apt.clientName}*, te saludamos de *${dealerName}* 🚘.`,
                '',
                'Tu cita ha quedado *CONFIRMADA* en nuestra agenda:',
                `📅 *Fecha:* ${dateHuman}`,
                `⏰ *Hora:* ${timeHuman}`,
                `🔑 *Tipo:* ${apt.appointmentType || 'Prueba de Manejo'}`,
                `🚘 *Unidad:* ${apt.vehicleTitle}${pricePart}`,
                address ? `📍 *Ubicación:* ${address}` : '',
                '',
                '¡Será un gusto recibirte en piso! Recuerda traer tu licencia vigente para la prueba de manejo.'
            ]
                .filter(Boolean)
                .join('\n');
        }

        const encoded = encodeURIComponent(msg);
        return clientDigits ? `https://wa.me/${clientDigits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    };

    window.DealerDataService = {
        SCOPE_ID,
        STORAGE_KEY,
        APPOINTMENTS_STORAGE_KEY,
        AUTH_SESSION_KEY,
        DAYS_ES_LONG,
        DAYS_ES_SHORT,
        MONTHS_ES_LONG,
        MONTHS_ES_SHORT,
        getTodayDateStr,
        parsePlainDate,
        formatPlainDate,
        addDaysToDateStr,
        addMonthsToYearMonth,
        getDaysInMonth,
        getDayOfWeek,
        formatHumanDateEs,
        timeToMinutes,
        minutesToTime,
        formatTime12h,
        formatCurrencyMXN,
        formatMileageKm,
        calculateFinancingQuote,
        normalizeVehicleRecord,
        getDefaultConfig,
        hasCustomChanges,
        getConfig,
        saveConfig,
        resetConfig,
        normalizeWaNumber,
        normalizeClientWaNumber,
        normalizeTelHref,
        buildWaUrl,
        extractIframeSrc,
        exportAsJsFile,
        getAppointments,
        saveAppointments,
        hasDemoAppointments,
        clearDemoAppointments,
        getDaySlots,
        findNextAvailableDate,
        createAppointment,
        updateAppointment,
        deleteAppointment,
        toggleBlockedDate,
        toggleBlockedSlot,
        buildVehicleWhatsAppUrl,
        buildFinancingWhatsAppUrl,
        buildTradeInWhatsAppUrl,
        buildDealerBookingWhatsAppUrl,
        buildClientWhatsAppUrl
    };
})();
