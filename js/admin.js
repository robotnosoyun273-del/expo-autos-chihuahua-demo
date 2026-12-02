/**
 * Motor Administrativo CRUD — Lotes de Autos Seminuevos (admin.js)
 * Incluye únicamente los 4 módulos operativos:
 * 1) Inventario de Autos (CRUD completo + compresión Canvas + estatus en 1 clic)
 * 2) Calendario de Citas (Mes, Día con bloqueo de horas y Lista + WhatsApp 1 clic al cliente)
 * 3) Simulador de Financiamiento (enganches, tasa anual, plazos y bancos)
 * 4) Contacto, WhatsApp, Horarios y Sucursales
 * (Sin edición de colores, tipografías ni logotipo para preservar la marca configurada por la agencia).
 */
document.addEventListener('DOMContentLoaded', () => {
    const service = window.DealerDataService;
    if (!service) {
        console.error('DealerDataService no está cargado.');
        return;
    }

    let state = service.getConfig();
    let appointments = service.getAppointments();
    let vehicleSearchQuery = '';
    let vehicleStatusFilter = 'all';
    let aptSearchQuery = '';
    let pendingConfirmCallback = null;

    // Inyectar acento de marca sutil en el header del admin (solo lectura)
    if (state.theme?.colors?.primary) {
        document.documentElement.style.setProperty('--adm-accent', state.theme.colors.primary);
    }

    // ==========================================
    // PIN PROTECTION GATE (Opcional)
    // ==========================================
    const pinLockScreen = document.getElementById('pin-lock-screen');
    const adminShell = document.getElementById('admin-shell');
    const pinUnlockForm = document.getElementById('pin-unlock-form');
    const pinUnlockInput = document.getElementById('pin-unlock-input');
    const pinErrorMsg = document.getElementById('pin-error-msg');
    const pinDemoHint = document.getElementById('pin-demo-hint');
    const lockNowBtn = document.getElementById('btn-lock-now');

    const bindPasswordEyeToggle = (btnId, inputId) => {
        const btn = document.getElementById(btnId);
        const input = document.getElementById(inputId);
        if (!btn || !input) return;
        btn.addEventListener('click', () => {
            const unmask = input.type === 'password';
            input.type = unmask ? 'text' : 'password';
            btn.setAttribute('aria-pressed', unmask ? 'true' : 'false');
            const icon = btn.querySelector('.material-symbols-outlined');
            if (icon) icon.textContent = unmask ? 'visibility_off' : 'visibility';
        });
    };

    bindPasswordEyeToggle('btn-toggle-unlock-pin', 'pin-unlock-input');
    bindPasswordEyeToggle('btn-toggle-cfg-pin', 'cfg-pin-code');

    const isSessionUnlocked = () => {
        try {
            return window.sessionStorage.getItem(service.AUTH_SESSION_KEY) === '1';
        } catch (_) {
            return false;
        }
    };

    const setSessionUnlocked = (unlocked) => {
        try {
            if (unlocked) window.sessionStorage.setItem(service.AUTH_SESSION_KEY, '1');
            else window.sessionStorage.removeItem(service.AUTH_SESSION_KEY);
        } catch (_) {}
    };

    const applyLockScreenState = () => {
        const sec = state.security || { pinEnabled: false, pin: '1234' };
        const activePin = String(sec.pin || '1234');
        const needsLock = Boolean(sec.pinEnabled) && !isSessionUnlocked();

        document.getElementById('pin-dealer-name').textContent = state.info?.name || 'Lote de Autos';
        if (pinDemoHint) pinDemoHint.hidden = activePin !== '1234';
        if (lockNowBtn) lockNowBtn.hidden = !sec.pinEnabled;

        if (needsLock) {
            pinLockScreen.hidden = false;
            adminShell.hidden = true;
            adminShell.inert = true;
            setTimeout(() => pinUnlockInput?.focus(), 40);
        } else {
            pinLockScreen.hidden = true;
            adminShell.hidden = false;
            adminShell.inert = false;
        }
    };

    pinUnlockForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        const entered = pinUnlockInput.value.trim();
        const expected = String(state.security?.pin || '1234');
        if (entered === expected) {
            pinErrorMsg.textContent = '';
            pinUnlockInput.value = '';
            setSessionUnlocked(true);
            applyLockScreenState();
        } else {
            pinErrorMsg.textContent = 'PIN incorrecto. Inténtalo de nuevo.';
            pinUnlockInput.select();
        }
    });

    lockNowBtn?.addEventListener('click', () => {
        setSessionUnlocked(false);
        applyLockScreenState();
    });

    // ==========================================
    // HELPERS & IMAGE COMPRESSION
    // ==========================================
    const escapeHTML = (str) => {
        const div = document.createElement('div');
        div.textContent = String(str ?? '');
        return div.innerHTML;
    };

    const statusEl = document.getElementById('admin-status');
    let statusTimer = null;
    const notifySaved = (msg = '✓ Cambios guardados') => {
        if (!statusEl) return;
        statusEl.textContent = msg;
        if (statusTimer) clearTimeout(statusTimer);
        statusTimer = setTimeout(() => {
            statusEl.textContent = '';
        }, 3200);
    };

    const persistConfigAndRefresh = (message) => {
        service.saveConfig(state);
        state = service.getConfig();
        renderAll();
        notifySaved(message);
    };

    const refreshAppointmentsState = (message = '') => {
        appointments = service.getAppointments();
        renderHeaderAndKpis();
        renderCalendarSection();
        if (message) notifySaved(message);
    };

    const readImageFileCompressed = (file, maxWidth = 1150, quality = 0.82) =>
        new Promise((resolve, reject) => {
            if (!file) return reject(new Error('Sin archivo'));
            const reader = new FileReader();
            reader.onload = (e) => {
                const isPng = file.type === 'image/png' || file.type === 'image/svg+xml';
                const img = new Image();
                img.onload = () => {
                    const scale = Math.min(1, maxWidth / Math.max(1, img.width));
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.round(img.width * scale);
                    canvas.height = Math.round(img.height * scale);
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', quality));
                };
                img.onerror = reject;
                img.src = e.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });

    // ==========================================
    // DIALOGS + LIGHT-DISMISS FALLBACK
    // ==========================================
    document.querySelectorAll('dialog.admin-dialog').forEach((dlg) => {
        dlg.addEventListener('close', () => {
            dlg.returnValue = '';
        });
        if (!('closedBy' in HTMLDialogElement.prototype)) {
            dlg.addEventListener('click', (event) => {
                if (event.target !== dlg) return;
                const rect = dlg.getBoundingClientRect();
                const inside =
                    rect.top <= event.clientY &&
                    event.clientY <= rect.top + rect.height &&
                    rect.left <= event.clientX &&
                    event.clientX <= rect.left + rect.width;
                if (!inside) dlg.close();
            });
        }
    });

    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const dlg = document.getElementById(btn.dataset.closeDialog);
            if (dlg && dlg.open) dlg.close();
        });
    });

    const confirmDialog = document.getElementById('confirm-dialog');
    const openConfirm = (title, message, acceptLabel, onConfirm) => {
        document.getElementById('confirm-dialog-title').textContent = title;
        document.getElementById('confirm-dialog-message').textContent = message;
        document.getElementById('confirm-dialog-accept').textContent = acceptLabel || 'Confirmar';
        pendingConfirmCallback = onConfirm;
        confirmDialog.showModal();
    };

    confirmDialog.addEventListener('close', () => {
        if (confirmDialog.returnValue === 'confirm' && typeof pendingConfirmCallback === 'function') {
            const cb = pendingConfirmCallback;
            pendingConfirmCallback = null;
            cb();
        } else {
            pendingConfirmCallback = null;
        }
        confirmDialog.returnValue = '';
    });

    // ==========================================
    // ACCESSIBLE TABS (modern-web-guidance: tabs)
    // ==========================================
    const tabs = Array.from(document.querySelectorAll('.admin-tablist [role="tab"]'));
    const panels = tabs.map((t) => document.querySelector(`[aria-labelledby="${t.id}"]`));

    const activateTab = (selectedTab, moveFocus = false) => {
        tabs.forEach((tab, idx) => {
            const isSelected = tab === selectedTab;
            tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
            tab.tabIndex = isSelected ? 0 : -1;
            if (panels[idx]) panels[idx].hidden = !isSelected;
        });
        selectedTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        if (moveFocus) selectedTab.focus();
    };

    tabs.forEach((tab, idx) => {
        tab.tabIndex = idx === 0 ? 0 : -1;
        tab.addEventListener('click', () => activateTab(tab, false));
        tab.addEventListener('keydown', (e) => {
            let nextIdx = null;
            if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
            if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
            if (e.key === 'Home') nextIdx = 0;
            if (e.key === 'End') nextIdx = tabs.length - 1;
            if (nextIdx !== null) {
                e.preventDefault();
                activateTab(tabs[nextIdx], true);
            }
        });
    });

    // ==========================================
    // HEADER BRAND (READ-ONLY) & KPIs
    // ==========================================
    const renderHeaderAndKpis = () => {
        const info = state.info || {};
        document.getElementById('admin-dealer-title').textContent = info.name || 'Lote de Autos';

        const logoSlot = document.getElementById('admin-brand-logo');
        if (logoSlot) {
            if (info.logo) {
                logoSlot.innerHTML = `<img src="${escapeHTML(info.logo)}" alt="${escapeHTML(info.name || '')}">`;
            } else if (info.logoSvg && info.logoSvg.trim().startsWith('<svg')) {
                logoSlot.innerHTML = info.logoSvg;
            } else {
                logoSlot.innerHTML = `<span class="material-symbols-outlined">directions_car</span>`;
            }
        }

        const syncPill = document.getElementById('sync-state-pill');
        if (service.hasCustomChanges()) {
            syncPill.textContent = 'Ediciones Activas';
            syncPill.classList.add('customized');
        } else {
            syncPill.textContent = 'Configuración Base';
            syncPill.classList.remove('customized');
        }

        const inv = state.inventory || [];
        const availCount = inv.filter((v) => v.status === 'available').length;
        const resCount = inv.filter((v) => v.status === 'reserved').length;
        const soldCount = inv.filter((v) => v.status === 'sold').length;
        document.getElementById('kpi-inventory-breakdown').textContent = `${availCount} disp · ${resCount} apart · ${soldCount} vend`;

        const activeApts = appointments.filter((a) => a.status !== 'cancelled');
        const pendingApts = appointments.filter((a) => a.status === 'pending');
        document.getElementById('kpi-appointments-count').textContent = `${activeApts.length} activas · ${pendingApts.length} pend.`;

        const fin = state.financing || {};
        document.getElementById('kpi-financing-summary').textContent =
            `${fin.minDownPaymentPercent || 20}% mín · ${fin.annualInterestRate || 14.99}%`;

        document.getElementById('kpi-whatsapp').textContent = `+${service.normalizeWaNumber(info.whatsapp)}`;

        const clearDemoBtn = document.getElementById('btn-clear-demo-apts');
        if (clearDemoBtn) clearDemoBtn.hidden = !service.hasDemoAppointments();
    };

    // ==========================================
    // MÓDULO 1: INVENTARIO DE AUTOS (CRUD + 1-CLICK STATUS)
    // ==========================================
    const inventoryTbody = document.getElementById('inventory-tbody');
    const vehicleDialog = document.getElementById('vehicle-dialog-admin');
    const vehicleForm = document.getElementById('vehicle-form-admin');

    const renderInventoryTable = () => {
        const list = state.inventory || [];
        const q = vehicleSearchQuery.trim().toLowerCase();

        const filtered = list
            .map((item, originalIndex) => ({ item, originalIndex }))
            .filter(({ item }) => {
                if (vehicleStatusFilter !== 'all' && item.status !== vehicleStatusFilter) {
                    return false;
                }
                if (!q) return true;
                const hay = `${item.make} ${item.model} ${item.version || ''} ${item.year} ${item.bodyType || ''} ${item.badge || ''}`.toLowerCase();
                return hay.includes(q);
            });

        document.getElementById('vehicles-count-label').textContent =
            filtered.length === list.length
                ? `${list.length} unidades en total`
                : `Mostrando ${filtered.length} de ${list.length} unidades`;

        if (filtered.length === 0) {
            inventoryTbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">No hay vehículos que coincidan con el filtro actual.</div></td></tr>`;
            return;
        }

        inventoryTbody.innerHTML = '';
        filtered.forEach(({ item, originalIndex }) => {
            const quote = service.calculateFinancingQuote(item.price, null, null, state.financing);
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <th scope="row">
                    <div class="vehicle-cell">
                        <img src="${escapeHTML(item.image)}" alt="" class="vehicle-thumb">
                        <div>
                            <div class="vehicle-title">
                                <span>${escapeHTML(item.make)} ${escapeHTML(item.model)} (${escapeHTML(item.year)})</span>
                                ${item.featured ? '<span class="badge-pill">★ Destacado</span>' : ''}
                            </div>
                            <div class="vehicle-sub">${escapeHTML(item.version || '')} · ${escapeHTML(item.bodyType || 'SUV')}</div>
                        </div>
                    </div>
                </th>
                <td>
                    <span class="price-pill">${escapeHTML(service.formatCurrencyMXN(item.price))}</span>
                    <div class="vehicle-sub" style="margin-top:3px;">Est. ${escapeHTML(service.formatCurrencyMXN(quote.monthlyPayment))}/mes</div>
                </td>
                <td>
                    <div class="vehicle-title" style="font-size:13px;">${escapeHTML(service.formatMileageKm(item.mileage))}</div>
                    <div class="vehicle-sub">${escapeHTML(item.transmission)} · ${escapeHTML(item.fuel)}</div>
                </td>
                <td>
                    <div class="quick-veh-status-group" role="group" aria-label="Cambiar estatus de ${escapeHTML(item.make)} ${escapeHTML(item.model)}">
                        <button type="button" class="qstatus-btn ${item.status === 'available' ? 'is-available' : ''}" data-qstatus="available" data-idx="${originalIndex}">Disp.</button>
                        <button type="button" class="qstatus-btn ${item.status === 'reserved' ? 'is-reserved' : ''}" data-qstatus="reserved" data-idx="${originalIndex}">Apartado</button>
                        <button type="button" class="qstatus-btn ${item.status === 'sold' ? 'is-sold' : ''}" data-qstatus="sold" data-idx="${originalIndex}">Vendido</button>
                    </div>
                </td>
                <td class="col-actions">
                    <div class="row-actions">
                        <button type="button" class="icon-btn" data-edit-veh="${originalIndex}" title="Editar ficha completa" aria-label="Editar ${escapeHTML(item.make)} ${escapeHTML(item.model)}">
                            <span class="material-symbols-outlined" aria-hidden="true">edit</span>
                        </button>
                        <button type="button" class="icon-btn" data-dup-veh="${originalIndex}" title="Duplicar vehículo" aria-label="Duplicar ${escapeHTML(item.make)} ${escapeHTML(item.model)}">
                            <span class="material-symbols-outlined" aria-hidden="true">content_copy</span>
                        </button>
                        <button type="button" class="icon-btn danger" data-del-veh="${originalIndex}" title="Eliminar vehículo" aria-label="Eliminar ${escapeHTML(item.make)} ${escapeHTML(item.model)}">
                            <span class="material-symbols-outlined" aria-hidden="true">delete</span>
                        </button>
                    </div>
                </td>
            `;
            inventoryTbody.appendChild(tr);
        });

        // 1-clic cambio rápido de estatus
        inventoryTbody.querySelectorAll('[data-qstatus]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.idx);
                const nextStatus = btn.dataset.qstatus;
                if (state.inventory[idx] && state.inventory[idx].status !== nextStatus) {
                    state.inventory[idx].status = nextStatus;
                    const labels = { available: 'Disponible', reserved: 'Apartado', sold: 'Vendido' };
                    persistConfigAndRefresh(`✓ Estatus actualizado a ${labels[nextStatus]}`);
                }
            });
        });

        inventoryTbody.querySelectorAll('[data-edit-veh]').forEach((btn) => {
            btn.addEventListener('click', () => openVehicleDialog(Number(btn.dataset.editVeh)));
        });

        inventoryTbody.querySelectorAll('[data-dup-veh]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.dupVeh);
                const source = state.inventory[idx];
                if (!source) return;
                const clone = JSON.parse(JSON.stringify(source));
                clone.id = `${source.id}-copia-${Date.now().toString(36).slice(-4)}`;
                clone.version = `${source.version || ''} (Copia)`.trim();
                clone.status = 'available';
                state.inventory.splice(idx + 1, 0, clone);
                persistConfigAndRefresh('✓ Unidad duplicada en inventario');
            });
        });

        inventoryTbody.querySelectorAll('[data-del-veh]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.delVeh);
                const target = state.inventory[idx];
                openConfirm(
                    'Eliminar vehículo del inventario',
                    `¿Seguro que deseas eliminar "${target?.make} ${target?.model} (${target?.year})" del catálogo?`,
                    'Eliminar',
                    () => {
                        state.inventory.splice(idx, 1);
                        persistConfigAndRefresh('✓ Vehículo eliminado');
                    }
                );
            });
        });
    };

    const renderGalleryPreviewStrip = () => {
        const preview = document.getElementById('veh-gallery-preview');
        const textarea = document.getElementById('veh-gallery');
        if (!preview || !textarea) return;

        const lines = textarea.value
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);

        preview.innerHTML = '';
        lines.forEach((src, idx) => {
            const box = document.createElement('div');
            box.className = 'gallery-mini-item';
            box.innerHTML = `
                <img src="${escapeHTML(src)}" alt="Foto ${idx + 1}">
                <button type="button" data-remove-gal="${idx}" aria-label="Quitar foto ${idx + 1}">&times;</button>
            `;
            preview.appendChild(box);
        });

        preview.querySelectorAll('[data-remove-gal]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const removeIdx = Number(btn.dataset.removeGal);
                const nextLines = lines.filter((_, i) => i !== removeIdx);
                textarea.value = nextLines.join('\n');
                renderGalleryPreviewStrip();
            });
        });
    };

    const openVehicleDialog = (index = -1) => {
        const isEdit = index >= 0 && state.inventory?.[index];
        document.getElementById('veh-dialog-title').textContent = isEdit
            ? 'Editar Ficha de Vehículo'
            : 'Agregar Nuevo Vehículo al Inventario';
        document.getElementById('veh-index').value = String(index);

        const v = isEdit
            ? state.inventory[index]
            : {
                  id: '',
                  make: '',
                  model: '',
                  version: '',
                  year: new Date().getFullYear(),
                  price: '',
                  mileage: '',
                  status: 'available',
                  bodyType: 'SUV',
                  transmission: 'Automática',
                  fuel: 'Gasolina',
                  traction: 'FWD',
                  engine: '',
                  colorExterior: '',
                  colorInterior: '',
                  badge: 'Seminuevo Certificado',
                  featured: false,
                  image: '',
                  gallery: [],
                  specs: {
                      factura: 'Original de Agencia',
                      duenos: 'Único Dueño',
                      garantia: '12 meses en motor y transmisión',
                      potencia: '',
                      rines: ''
                  },
                  features: []
              };

        document.getElementById('veh-id').value = v.id || '';
        document.getElementById('veh-make').value = v.make || '';
        document.getElementById('veh-model').value = v.model || '';
        document.getElementById('veh-year').value = v.year || new Date().getFullYear();
        document.getElementById('veh-version').value = v.version || '';
        document.getElementById('veh-price').value = v.price !== '' ? v.price : '';
        document.getElementById('veh-mileage').value = v.mileage !== '' ? v.mileage : '';
        document.getElementById('veh-status').value = v.status || 'available';
        document.getElementById('veh-body').value = v.bodyType || 'SUV';
        document.getElementById('veh-transmission').value = v.transmission || 'Automática';
        document.getElementById('veh-fuel').value = v.fuel || 'Gasolina';
        document.getElementById('veh-traction').value = v.traction || '';
        document.getElementById('veh-engine').value = v.engine || '';
        document.getElementById('veh-ext-color').value = v.colorExterior || '';
        document.getElementById('veh-int-color').value = v.colorInterior || '';
        document.getElementById('veh-badge').value = v.badge || '';
        document.getElementById('veh-featured').checked = Boolean(v.featured);
        document.getElementById('veh-image').value = v.image || '';
        document.getElementById('veh-gallery').value = (v.gallery || []).join('\n');

        document.getElementById('veh-spec-factura').value = v.specs?.factura || '';
        document.getElementById('veh-spec-duenos').value = v.specs?.duenos || '';
        document.getElementById('veh-spec-garantia').value = v.specs?.garantia || '';
        document.getElementById('veh-spec-potencia').value = v.specs?.potencia || '';
        document.getElementById('veh-spec-rines').value = v.specs?.rines || '';
        document.getElementById('veh-features').value = (v.features || []).join('\n');

        renderGalleryPreviewStrip();
        vehicleDialog.showModal();
    };

    document.getElementById('btn-add-vehicle').addEventListener('click', () => openVehicleDialog(-1));
    document.getElementById('vehicle-search-form').addEventListener('submit', (e) => e.preventDefault());
    document.getElementById('search-vehicles').addEventListener('input', (e) => {
        vehicleSearchQuery = e.target.value || '';
        renderInventoryTable();
    });

    document.querySelectorAll('[data-inv-status]').forEach((pill) => {
        pill.addEventListener('click', () => {
            vehicleStatusFilter = pill.dataset.invStatus;
            document.querySelectorAll('[data-inv-status]').forEach((p) => p.classList.remove('active'));
            pill.classList.add('active');
            renderInventoryTable();
        });
    });

    document.getElementById('veh-gallery').addEventListener('input', renderGalleryPreviewStrip);

    // Subida comprimida de foto principal
    document.getElementById('upload-veh-main').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const compressed = await readImageFileCompressed(file, 1150, 0.82);
            document.getElementById('veh-image').value = compressed;
            const galEl = document.getElementById('veh-gallery');
            const currentGal = galEl.value.split('\n').map((s) => s.trim()).filter(Boolean);
            if (!currentGal.includes(compressed)) {
                galEl.value = [compressed, ...currentGal].join('\n');
                renderGalleryPreviewStrip();
            }
            notifySaved('✓ Foto principal comprimida y lista');
        } catch (err) {
            console.error(err);
        }
        e.target.value = '';
    });

    // Subida múltiple comprimida a galería
    document.getElementById('upload-veh-gallery').addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        const galEl = document.getElementById('veh-gallery');
        const currentGal = galEl.value.split('\n').map((s) => s.trim()).filter(Boolean);

        for (const file of files) {
            try {
                const compressed = await readImageFileCompressed(file, 1150, 0.8);
                currentGal.push(compressed);
                if (!document.getElementById('veh-image').value.trim()) {
                    document.getElementById('veh-image').value = compressed;
                }
            } catch (err) {
                console.error(err);
            }
        }
        galEl.value = currentGal.join('\n');
        renderGalleryPreviewStrip();
        notifySaved(`✓ ${files.length} foto(s) agregada(s) a la galería`);
        e.target.value = '';
    });

    vehicleForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!Array.isArray(state.inventory)) state.inventory = [];

        const idx = Number(document.getElementById('veh-index').value);
        const make = document.getElementById('veh-make').value.trim();
        const model = document.getElementById('veh-model').value.trim();
        const year = Number(document.getElementById('veh-year').value) || new Date().getFullYear();
        const existingId = document.getElementById('veh-id').value.trim();
        const generatedId =
            existingId ||
            `${make}-${model}-${year}-${Date.now().toString(36).slice(-4)}`
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '');

        const mainImg = document.getElementById('veh-image').value.trim();
        const galleryArr = document
            .getElementById('veh-gallery')
            .value.split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
        if (mainImg && !galleryArr.includes(mainImg)) {
            galleryArr.unshift(mainImg);
        }

        const record = service.normalizeVehicleRecord({
            id: generatedId,
            make,
            model,
            version: document.getElementById('veh-version').value.trim(),
            year,
            price: Number(document.getElementById('veh-price').value) || 0,
            mileage: Number(document.getElementById('veh-mileage').value) || 0,
            status: document.getElementById('veh-status').value,
            bodyType: document.getElementById('veh-body').value,
            transmission: document.getElementById('veh-transmission').value,
            fuel: document.getElementById('veh-fuel').value,
            traction: document.getElementById('veh-traction').value.trim(),
            engine: document.getElementById('veh-engine').value.trim(),
            colorExterior: document.getElementById('veh-ext-color').value.trim(),
            colorInterior: document.getElementById('veh-int-color').value.trim(),
            badge: document.getElementById('veh-badge').value.trim(),
            featured: document.getElementById('veh-featured').checked,
            image: mainImg,
            gallery: galleryArr,
            specs: {
                factura: document.getElementById('veh-spec-factura').value.trim(),
                duenos: document.getElementById('veh-spec-duenos').value.trim(),
                garantia: document.getElementById('veh-spec-garantia').value.trim(),
                potencia: document.getElementById('veh-spec-potencia').value.trim(),
                rines: document.getElementById('veh-spec-rines').value.trim()
            },
            features: document
                .getElementById('veh-features')
                .value.split('\n')
                .map((f) => f.trim())
                .filter(Boolean)
        });

        if (idx >= 0 && state.inventory[idx]) {
            state.inventory[idx] = record;
        } else {
            state.inventory.unshift(record);
        }

        vehicleDialog.close();
        persistConfigAndRefresh('✓ Vehículo guardado en inventario');
    });

    // ==========================================
    // MÓDULO 2: CALENDARIO DE CITAS (MES | DÍA | LISTA)
    // ==========================================
    const todayStr = service.getTodayDateStr();
    const todayParts = service.parsePlainDate(todayStr);
    let calViewMode = 'month';
    let calViewYear = todayParts.year;
    let calViewMonth = todayParts.month;
    let selectedDayStr = todayStr;
    let statusFilter = 'all';
    let tempBlockedDates = [];

    const statusMeta = {
        pending: { label: 'Pendiente', cls: 'status-pending' },
        confirmed: { label: 'Confirmada', cls: 'status-confirmed' },
        completed: { label: 'Atendida', cls: 'status-completed' },
        cancelled: { label: 'Cancelada', cls: 'status-cancelled' }
    };

    const filterAppointmentsByStatus = (list) => {
        if (statusFilter === 'all') return list;
        return list.filter((a) => a.status === statusFilter);
    };

    const buildOneClickWaButtonsHTML = (apt) => {
        const confirmUrl = service.buildClientWhatsAppUrl(apt, 'confirm', state);
        const remindUrl = service.buildClientWhatsAppUrl(apt, 'reminder', state);
        return `
            <a href="${escapeHTML(confirmUrl)}" target="_blank" rel="noopener noreferrer"
               class="btn-wa-mini confirm" data-auto-confirm="${escapeHTML(apt.id)}"
               title="Enviar confirmación por WhatsApp a ${escapeHTML(apt.clientName)}">
                ✅ Confirmar WA
            </a>
            <a href="${escapeHTML(remindUrl)}" target="_blank" rel="noopener noreferrer"
               class="btn-wa-mini remind"
               title="Enviar recordatorio por WhatsApp a ${escapeHTML(apt.clientName)}">
                🔔 Recordar WA
            </a>
        `;
    };

    const wireAutoConfirmLinks = (container) => {
        container.querySelectorAll('[data-auto-confirm]').forEach((link) => {
            link.addEventListener('click', () => {
                const aptId = link.dataset.autoConfirm;
                const target = appointments.find((a) => a.id === aptId);
                if (target && target.status === 'pending') {
                    try {
                        service.updateAppointment(aptId, { status: 'confirmed' });
                        refreshAppointmentsState('✓ Cita marcada como Confirmada');
                    } catch (_) {}
                }
            });
        });
    };

    const renderMonthView = () => {
        document.getElementById('cal-admin-period-label').textContent =
            `${service.MONTHS_ES_LONG[calViewMonth - 1]} ${calViewYear}`;

        const monthGrid = document.getElementById('admin-month-grid');
        const firstDateStr = service.formatPlainDate({ year: calViewYear, month: calViewMonth, day: 1 });
        const startDow = service.getDayOfWeek(firstDateStr);
        const totalDays = service.getDaysInMonth(calViewYear, calViewMonth);

        monthGrid.innerHTML = '';
        for (let i = 0; i < startDow; i++) {
            const empty = document.createElement('div');
            empty.className = 'month-cell is-empty';
            monthGrid.appendChild(empty);
        }

        for (let day = 1; day <= totalDays; day++) {
            const dateStr = service.formatPlainDate({ year: calViewYear, month: calViewMonth, day });
            const dow = service.getDayOfWeek(dateStr);
            const dayRule = state.schedule?.days?.[dow] || state.schedule?.days?.[String(dow)];
            const isBlocked = (state.schedule?.blockedDates || []).includes(dateStr);
            const isClosed = !dayRule?.enabled || isBlocked;

            const dayApts = filterAppointmentsByStatus(appointments.filter((a) => a.date === dateStr));

            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = 'month-cell';
            if (dateStr === service.getTodayDateStr()) cell.classList.add('is-today');
            if (dateStr === selectedDayStr) cell.classList.add('is-selected');
            if (isClosed) cell.classList.add('is-closed');

            const pillsHTML = dayApts
                .slice(0, 3)
                .map((apt) => {
                    const meta = statusMeta[apt.status] || statusMeta.pending;
                    return `<div class="month-apt-pill ${meta.cls}">${escapeHTML(service.formatTime12h(apt.time))} · ${escapeHTML(apt.clientName)}</div>`;
                })
                .join('');

            const moreHTML =
                dayApts.length > 3 ? `<div class="month-apt-more">+${dayApts.length - 3} más</div>` : '';

            cell.innerHTML = `
                <div class="month-cell-top">
                    <span class="month-day-num">${day}</span>
                    ${isBlocked ? '<span class="cell-closed-tag">Bloqueado</span>' : !dayRule?.enabled ? '<span class="cell-closed-tag">Cerrado</span>' : ''}
                </div>
                ${pillsHTML}
                ${moreHTML}
            `;

            cell.addEventListener('click', () => {
                selectedDayStr = dateStr;
                renderMonthView();
            });
            monthGrid.appendChild(cell);
        }

        renderDayInspector();
    };

    const renderDayInspector = () => {
        document.getElementById('inspector-date-title').textContent = service.formatHumanDateEs(selectedDayStr);

        const isBlocked = (state.schedule?.blockedDates || []).includes(selectedDayStr);
        const dow = service.getDayOfWeek(selectedDayStr);
        const dayRule = state.schedule?.days?.[dow] || state.schedule?.days?.[String(dow)];
        const dayBadge = document.getElementById('inspector-date-badge');
        const blockBtn = document.getElementById('btn-toggle-block-day');

        if (isBlocked) {
            dayBadge.textContent = 'Día Bloqueado';
            blockBtn.textContent = '🔓 Desbloquear Día';
        } else if (!dayRule?.enabled) {
            dayBadge.textContent = 'Día Cerrado';
            blockBtn.textContent = '🔒 Bloquear Fecha';
        } else {
            const info = service.getDaySlots(selectedDayStr, { ignoreLeadTime: true });
            dayBadge.textContent = `${info.availableCount} hrs libres`;
            blockBtn.textContent = '🔒 Bloquear Día';
        }

        const listEl = document.getElementById('inspector-apts-list');
        const dayApts = filterAppointmentsByStatus(appointments.filter((a) => a.date === selectedDayStr));

        if (dayApts.length === 0) {
            listEl.innerHTML = `<div class="empty-state">Sin citas programadas para este día.</div>`;
            return;
        }

        listEl.innerHTML = '';
        dayApts.forEach((apt) => {
            const meta = statusMeta[apt.status] || statusMeta.pending;
            const card = document.createElement('div');
            card.className = 'apt-mini-card';
            card.innerHTML = `
                <div class="apt-mini-top">
                    <span class="apt-mini-time">⏰ ${escapeHTML(service.formatTime12h(apt.time))}</span>
                    <span class="status-chip ${meta.cls}">${meta.label}</span>
                </div>
                <div class="apt-mini-client">👤 ${escapeHTML(apt.clientName)}</div>
                <div class="apt-mini-meta">
                    🚘 ${escapeHTML(apt.vehicleTitle)}${apt.vehiclePrice ? ` (${escapeHTML(apt.vehiclePrice)})` : ''}<br>
                    🔑 ${escapeHTML(apt.appointmentType || 'Prueba de Manejo')} · 📞 ${escapeHTML(apt.clientPhone)}
                </div>
                <div class="apt-wa-row">
                    ${buildOneClickWaButtonsHTML(apt)}
                    <button type="button" class="btn-secondary btn-sm" data-open-apt="${escapeHTML(apt.id)}">Editar</button>
                </div>
            `;
            listEl.appendChild(card);
        });

        wireAutoConfirmLinks(listEl);
        listEl.querySelectorAll('[data-open-apt]').forEach((btn) => {
            btn.addEventListener('click', () => openAppointmentDialog(btn.dataset.openApt));
        });
    };

    const renderDayTimelineView = () => {
        document.getElementById('cal-admin-period-label').textContent =
            service.formatHumanDateEs(selectedDayStr, true);
        document.getElementById('dayview-title').textContent = service.formatHumanDateEs(selectedDayStr);

        const isBlockedDate = (state.schedule?.blockedDates || []).includes(selectedDayStr);
        document.getElementById('btn-dayview-block-day').textContent = isBlockedDate
            ? '🔓 Desbloquear Día Completo'
            : '🔒 Bloquear Día Completo';

        const selDow = service.getDayOfWeek(selectedDayStr);
        const weekStart = service.addDaysToDateStr(selectedDayStr, -selDow);
        const weekStrip = document.getElementById('admin-week-strip');
        weekStrip.innerHTML = '';

        for (let d = 0; d < 7; d++) {
            const dStr = service.addDaysToDateStr(weekStart, d);
            const parts = service.parsePlainDate(dStr);
            const count = appointments.filter((a) => a.date === dStr && a.status !== 'cancelled').length;

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `week-day-btn${dStr === selectedDayStr ? ' active' : ''}`;
            btn.innerHTML = `
                <span class="week-day-name">${service.DAYS_ES_SHORT[d]}</span>
                <span class="week-day-num">${parts.day}</span>
                <span class="week-day-count">${count} citas</span>
            `;
            btn.addEventListener('click', () => {
                selectedDayStr = dStr;
                const p = service.parsePlainDate(dStr);
                calViewYear = p.year;
                calViewMonth = p.month;
                renderDayTimelineView();
            });
            weekStrip.appendChild(btn);
        }

        const timelineEl = document.getElementById('admin-day-timeline');
        const daySlotsInfo = service.getDaySlots(selectedDayStr, { ignoreLeadTime: true });

        if (daySlotsInfo.closed) {
            const msg =
                daySlotsInfo.reason === 'blocked_date'
                    ? 'Este día está bloqueado manualmente. Puedes desbloquearlo con el botón superior.'
                    : 'Día marcado como cerrado en la configuración de horarios hábiles.';
            timelineEl.innerHTML = `<div class="empty-state">${escapeHTML(msg)}</div>`;
            return;
        }

        timelineEl.innerHTML = '';
        daySlotsInfo.slots.forEach((slot) => {
            const row = document.createElement('div');
            if (slot.status === 'booked' && slot.appointment) {
                const apt = slot.appointment;
                if (statusFilter !== 'all' && apt.status !== statusFilter) return;
                const meta = statusMeta[apt.status] || statusMeta.pending;
                row.className = 'timeline-row is-booked';
                row.innerHTML = `
                    <div class="timeline-hour">${escapeHTML(slot.label)}</div>
                    <div class="timeline-body">
                        <div>
                            <div style="font-weight:700;font-size:14px;">
                                👤 ${escapeHTML(apt.clientName)}
                                <span class="status-chip ${meta.cls}" style="margin-left:6px;">${meta.label}</span>
                            </div>
                            <div style="font-size:13px;color:#475569;">
                                🚘 ${escapeHTML(apt.vehicleTitle)} · 🔑 ${escapeHTML(apt.appointmentType || 'Prueba de Manejo')} · 📞 ${escapeHTML(apt.clientPhone)}
                            </div>
                        </div>
                        <div class="apt-wa-row">
                            ${buildOneClickWaButtonsHTML(apt)}
                            <button type="button" class="btn-secondary btn-sm" data-open-apt="${escapeHTML(apt.id)}">Editar</button>
                        </div>
                    </div>
                `;
            } else if (slot.status === 'blocked') {
                row.className = 'timeline-row is-blocked';
                row.innerHTML = `
                    <div class="timeline-hour">${escapeHTML(slot.label)}</div>
                    <div class="timeline-body">
                        <span>🔒 Horario bloqueado manualmente</span>
                        <button type="button" class="btn-secondary btn-sm" data-toggle-slot="${escapeHTML(slot.time)}">
                            🔓 Desbloquear hora
                        </button>
                    </div>
                `;
            } else {
                row.className = 'timeline-row';
                row.innerHTML = `
                    <div class="timeline-hour">${escapeHTML(slot.label)}</div>
                    <div class="timeline-body">
                        <span style="color:#16A34A;font-size:13px;font-weight:600;">● Disponible</span>
                        <div class="row-actions">
                            <button type="button" class="btn-secondary btn-sm" data-book-slot="${escapeHTML(slot.time)}">
                                + Agendar aquí
                            </button>
                            <button type="button" class="icon-btn" data-toggle-slot="${escapeHTML(slot.time)}" title="Bloquear esta hora" aria-label="Bloquear ${escapeHTML(slot.label)}">
                                <span class="material-symbols-outlined" aria-hidden="true">block</span>
                            </button>
                        </div>
                    </div>
                `;
            }
            timelineEl.appendChild(row);
        });

        wireAutoConfirmLinks(timelineEl);
        timelineEl.querySelectorAll('[data-open-apt]').forEach((btn) => {
            btn.addEventListener('click', () => openAppointmentDialog(btn.dataset.openApt));
        });
        timelineEl.querySelectorAll('[data-book-slot]').forEach((btn) => {
            btn.addEventListener('click', () =>
                openAppointmentDialog(null, { date: selectedDayStr, time: btn.dataset.bookSlot })
            );
        });
        timelineEl.querySelectorAll('[data-toggle-slot]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const blocked = service.toggleBlockedSlot(selectedDayStr, btn.dataset.toggleSlot);
                state = service.getConfig();
                renderDayTimelineView();
                notifySaved(blocked ? '✓ Hora bloqueada' : '✓ Hora habilitada');
            });
        });
    };

    const renderListView = () => {
        document.getElementById('cal-admin-period-label').textContent = 'Todas las Citas';
        const q = aptSearchQuery.trim().toLowerCase();

        const filtered = filterAppointmentsByStatus(appointments).filter((apt) => {
            if (!q) return true;
            return (
                (apt.clientName || '').toLowerCase().includes(q) ||
                (apt.clientPhone || '').toLowerCase().includes(q) ||
                (apt.vehicleTitle || '').toLowerCase().includes(q) ||
                (apt.date || '').includes(q)
            );
        });

        document.getElementById('appointments-count-label').textContent = `${filtered.length} citas mostradas`;

        const tbody = document.getElementById('appointments-tbody');
        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">No hay citas registradas con estos criterios.</div></td></tr>`;
            return;
        }

        tbody.innerHTML = '';
        filtered.forEach((apt) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <th scope="row">
                    <div class="vehicle-title">${escapeHTML(service.formatHumanDateEs(apt.date, true))}</div>
                    <div class="vehicle-sub">⏰ ${escapeHTML(service.formatTime12h(apt.time))}</div>
                </th>
                <td>
                    <div class="vehicle-title">${escapeHTML(apt.clientName)}</div>
                    <div class="vehicle-sub">📞 ${escapeHTML(apt.clientPhone)}</div>
                </td>
                <td>
                    <div class="vehicle-title">${escapeHTML(apt.vehicleTitle)}</div>
                    <div class="vehicle-sub">${escapeHTML(apt.appointmentType || 'Prueba de Manejo')}${apt.branchName ? ` · 📍 ${escapeHTML(apt.branchName)}` : ''}</div>
                </td>
                <td>
                    <select class="compact-select" data-quick-status="${escapeHTML(apt.id)}" aria-label="Cambiar estatus de ${escapeHTML(apt.clientName)}">
                        <option value="pending" ${apt.status === 'pending' ? 'selected' : ''}>⏳ Pendiente</option>
                        <option value="confirmed" ${apt.status === 'confirmed' ? 'selected' : ''}>✅ Confirmada</option>
                        <option value="completed" ${apt.status === 'completed' ? 'selected' : ''}>🚘 Atendida</option>
                        <option value="cancelled" ${apt.status === 'cancelled' ? 'selected' : ''}>✕ Cancelada</option>
                    </select>
                </td>
                <td>
                    <div class="apt-wa-row">
                        ${buildOneClickWaButtonsHTML(apt)}
                    </div>
                </td>
                <td class="col-actions">
                    <div class="row-actions">
                        <button type="button" class="icon-btn" data-open-apt="${escapeHTML(apt.id)}" aria-label="Editar cita de ${escapeHTML(apt.clientName)}">
                            <span class="material-symbols-outlined" aria-hidden="true">edit</span>
                        </button>
                        <button type="button" class="icon-btn danger" data-del-apt="${escapeHTML(apt.id)}" aria-label="Eliminar cita de ${escapeHTML(apt.clientName)}">
                            <span class="material-symbols-outlined" aria-hidden="true">delete</span>
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });

        wireAutoConfirmLinks(tbody);
        tbody.querySelectorAll('[data-quick-status]').forEach((sel) => {
            sel.addEventListener('change', () => {
                try {
                    service.updateAppointment(sel.dataset.quickStatus, { status: sel.value });
                    refreshAppointmentsState('✓ Estatus de cita actualizado');
                } catch (err) {
                    alert(err.message);
                    renderListView();
                }
            });
        });
        tbody.querySelectorAll('[data-open-apt]').forEach((btn) => {
            btn.addEventListener('click', () => openAppointmentDialog(btn.dataset.openApt));
        });
        tbody.querySelectorAll('[data-del-apt]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const target = appointments.find((a) => a.id === btn.dataset.delApt);
                openConfirm(
                    'Eliminar cita',
                    `¿Eliminar definitivamente la cita de "${target?.clientName}"?`,
                    'Eliminar',
                    () => {
                        service.deleteAppointment(btn.dataset.delApt);
                        refreshAppointmentsState('✓ Cita eliminada');
                    }
                );
            });
        });
    };

    const renderCalendarSection = () => {
        document.getElementById('cal-subview-month').hidden = calViewMode !== 'month';
        document.getElementById('cal-subview-day').hidden = calViewMode !== 'day';
        document.getElementById('cal-subview-list').hidden = calViewMode !== 'list';

        const navWrap = document.getElementById('cal-period-nav-wrap');
        if (navWrap) navWrap.style.visibility = calViewMode === 'list' ? 'hidden' : 'visible';

        document.querySelectorAll('[data-cal-view]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.calView === calViewMode);
        });

        if (calViewMode === 'month') renderMonthView();
        else if (calViewMode === 'day') renderDayTimelineView();
        else renderListView();
    };

    document.querySelectorAll('[data-cal-view]').forEach((btn) => {
        btn.addEventListener('click', () => {
            calViewMode = btn.dataset.calView;
            renderCalendarSection();
        });
    });

    document.getElementById('cal-admin-prev').addEventListener('click', () => {
        if (calViewMode === 'month') {
            const prev = service.addMonthsToYearMonth(calViewYear, calViewMonth, -1);
            calViewYear = prev.year;
            calViewMonth = prev.month;
        } else if (calViewMode === 'day') {
            selectedDayStr = service.addDaysToDateStr(selectedDayStr, -1);
            const p = service.parsePlainDate(selectedDayStr);
            calViewYear = p.year;
            calViewMonth = p.month;
        }
        renderCalendarSection();
    });

    document.getElementById('cal-admin-next').addEventListener('click', () => {
        if (calViewMode === 'month') {
            const next = service.addMonthsToYearMonth(calViewYear, calViewMonth, 1);
            calViewYear = next.year;
            calViewMonth = next.month;
        } else if (calViewMode === 'day') {
            selectedDayStr = service.addDaysToDateStr(selectedDayStr, 1);
            const p = service.parsePlainDate(selectedDayStr);
            calViewYear = p.year;
            calViewMonth = p.month;
        }
        renderCalendarSection();
    });

    document.getElementById('cal-admin-today').addEventListener('click', () => {
        selectedDayStr = service.getTodayDateStr();
        const p = service.parsePlainDate(selectedDayStr);
        calViewYear = p.year;
        calViewMonth = p.month;
        renderCalendarSection();
    });

    document.getElementById('cal-status-filter').addEventListener('change', (e) => {
        statusFilter = e.target.value;
        renderCalendarSection();
    });

    document.getElementById('apt-search-form').addEventListener('submit', (e) => e.preventDefault());
    document.getElementById('search-appointments').addEventListener('input', (e) => {
        aptSearchQuery = e.target.value || '';
        renderListView();
    });

    const handleToggleBlockSelectedDay = () => {
        const blocked = service.toggleBlockedDate(selectedDayStr);
        state = service.getConfig();
        renderCalendarSection();
        notifySaved(blocked ? '✓ Día completo bloqueado' : '✓ Día desbloqueado');
    };

    document.getElementById('btn-toggle-block-day').addEventListener('click', handleToggleBlockSelectedDay);
    document.getElementById('btn-dayview-block-day').addEventListener('click', handleToggleBlockSelectedDay);

    document.getElementById('btn-clear-demo-apts').addEventListener('click', () => {
        openConfirm(
            'Limpiar citas de muestra',
            'Se eliminarán las citas de demostración iniciales. Las citas reales creadas se conservarán.',
            'Limpiar muestra',
            () => {
                service.clearDemoAppointments();
                refreshAppointmentsState('✓ Citas de muestra eliminadas');
            }
        );
    });

    // Dialog Crear / Editar Cita
    const aptDialog = document.getElementById('appointment-dialog-admin');
    const aptForm = document.getElementById('appointment-form-admin');

    const populateAptTimeOptions = (dateStr, currentAptId = '', preferredTime = '') => {
        const timeSelect = document.getElementById('apt-time');
        const branchId = document.getElementById('apt-branch')?.value || '';
        const info = service.getDaySlots(dateStr, {
            branchId,
            excludeAppointmentId: currentAptId,
            ignoreLeadTime: true
        });

        timeSelect.innerHTML = '';
        const baseTimes =
            info.slots.length > 0
                ? info.slots
                : ['09:00', '10:00', '11:00', '12:00', '13:00', '15:00', '16:00', '17:00', '18:00'].map((t) => ({
                      time: t,
                      label: service.formatTime12h(t),
                      status: 'available',
                      available: true
                  }));

        baseTimes.forEach((slot) => {
            const opt = document.createElement('option');
            opt.value = slot.time;
            if (slot.status === 'booked' && slot.time !== preferredTime) {
                opt.disabled = true;
                opt.textContent = `${slot.label} — Ocupado (${slot.appointment?.clientName || ''})`;
            } else if (slot.status === 'blocked' && slot.time !== preferredTime) {
                opt.textContent = `${slot.label} — Hora bloqueada`;
            } else {
                opt.textContent = slot.label;
            }
            timeSelect.appendChild(opt);
        });

        if (preferredTime && ![...timeSelect.options].some((o) => o.value === preferredTime)) {
            const customOpt = document.createElement('option');
            customOpt.value = preferredTime;
            customOpt.textContent = service.formatTime12h(preferredTime);
            timeSelect.prepend(customOpt);
        }

        if (preferredTime) {
            timeSelect.value = preferredTime;
        } else {
            const firstAvail = [...timeSelect.options].find((o) => !o.disabled);
            if (firstAvail) timeSelect.value = firstAvail.value;
        }
    };

    const syncDialogClientWaLinks = () => {
        const vehSel = document.getElementById('apt-vehicle');
        const selOpt = vehSel?.selectedOptions?.[0];
        const draft = {
            clientName: document.getElementById('apt-client-name').value.trim() || 'Cliente',
            clientPhone: document.getElementById('apt-client-phone').value.trim(),
            appointmentType: document.getElementById('apt-type').value,
            vehicleTitle: selOpt?.dataset?.title || vehSel.value || 'Vehículo en piso',
            vehiclePrice: selOpt?.dataset?.price || '',
            branchId: document.getElementById('apt-branch').value,
            date: document.getElementById('apt-date').value || selectedDayStr,
            time: document.getElementById('apt-time').value || '11:00'
        };

        document.getElementById('apt-btn-wa-confirm').href =
            service.buildClientWhatsAppUrl(draft, 'confirm', state);
        document.getElementById('apt-btn-wa-reminder').href =
            service.buildClientWhatsAppUrl(draft, 'reminder', state);
    };

    const openAppointmentDialog = (aptId = null, defaults = {}) => {
        document.getElementById('apt-error-msg').textContent = '';
        const existing = aptId ? appointments.find((a) => a.id === aptId) : null;

        document.getElementById('apt-dialog-title').textContent = existing
            ? 'Editar Cita de Prueba de Manejo'
            : 'Nueva Cita Manual';
        document.getElementById('apt-id').value = existing ? existing.id : '';
        document.getElementById('btn-delete-apt').hidden = !existing;

        const vehSelect = document.getElementById('apt-vehicle');
        vehSelect.innerHTML = `<option value="Ver unidades en piso" data-id="" data-title="Ver unidades en piso" data-price="">Ver varias unidades en sucursal</option>`;
        (state.inventory || []).forEach((v) => {
            const title = `${v.make} ${v.model} ${v.year}`;
            const price = service.formatCurrencyMXN(v.price);
            const opt = document.createElement('option');
            opt.value = title;
            opt.dataset.id = v.id;
            opt.dataset.title = title;
            opt.dataset.price = price;
            opt.textContent = `${title} — ${price}`;
            vehSelect.appendChild(opt);
        });
        if (existing?.vehicleTitle && ![...vehSelect.options].some((o) => o.value === existing.vehicleTitle)) {
            const extra = document.createElement('option');
            extra.value = existing.vehicleTitle;
            extra.dataset.title = existing.vehicleTitle;
            extra.dataset.price = existing.vehiclePrice || '';
            extra.textContent = existing.vehicleTitle;
            vehSelect.appendChild(extra);
        }

        const branches = state.contact?.branches || [];
        const brField = document.getElementById('apt-branch-field');
        const brSelect = document.getElementById('apt-branch');
        if (branches.length > 0) {
            brField.style.display = 'flex';
            brSelect.innerHTML = '';
            branches.forEach((b) => {
                const opt = document.createElement('option');
                opt.value = b.id;
                opt.textContent = b.shortName || b.name;
                brSelect.appendChild(opt);
            });
        } else {
            brField.style.display = 'none';
            brSelect.innerHTML = '';
        }

        const targetDate = existing?.date || defaults.date || selectedDayStr;
        document.getElementById('apt-status').value = existing?.status || 'confirmed';
        document.getElementById('apt-type').value = existing?.appointmentType || 'Prueba de Manejo';
        document.getElementById('apt-client-name').value = existing?.clientName || '';
        document.getElementById('apt-client-phone').value = existing?.clientPhone || '';
        vehSelect.value = existing?.vehicleTitle || vehSelect.options[1]?.value || 'Ver unidades en piso';
        if (existing?.branchId && branches.length > 0) brSelect.value = existing.branchId;
        document.getElementById('apt-date').value = targetDate;
        populateAptTimeOptions(targetDate, existing?.id || '', existing?.time || defaults.time || '');
        document.getElementById('apt-notes').value = existing?.notes || '';

        syncDialogClientWaLinks();
        aptDialog.showModal();
    };

    document.getElementById('apt-date').addEventListener('change', (e) => {
        populateAptTimeOptions(
            e.target.value,
            document.getElementById('apt-id').value,
            document.getElementById('apt-time').value
        );
        syncDialogClientWaLinks();
    });

    ['apt-client-name', 'apt-client-phone', 'apt-type', 'apt-vehicle', 'apt-branch', 'apt-time'].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', syncDialogClientWaLinks);
        document.getElementById(id)?.addEventListener('change', syncDialogClientWaLinks);
    });

    document.getElementById('apt-btn-wa-confirm').addEventListener('click', () => {
        const id = document.getElementById('apt-id').value;
        if (id && document.getElementById('apt-status').value === 'pending') {
            document.getElementById('apt-status').value = 'confirmed';
            try {
                service.updateAppointment(id, { status: 'confirmed' });
                refreshAppointmentsState('✓ Cita marcada como Confirmada');
            } catch (_) {}
        }
    });

    document.getElementById('btn-add-appointment').addEventListener('click', () =>
        openAppointmentDialog(null, { date: selectedDayStr })
    );
    document.getElementById('btn-inspector-new-apt').addEventListener('click', () =>
        openAppointmentDialog(null, { date: selectedDayStr })
    );
    document.getElementById('btn-dayview-new-apt').addEventListener('click', () =>
        openAppointmentDialog(null, { date: selectedDayStr })
    );

    document.getElementById('btn-delete-apt').addEventListener('click', () => {
        const id = document.getElementById('apt-id').value;
        if (!id) return;
        aptDialog.close();
        openConfirm('Eliminar cita', '¿Seguro que deseas eliminar esta cita de la agenda?', 'Eliminar', () => {
            service.deleteAppointment(id);
            refreshAppointmentsState('✓ Cita eliminada');
        });
    });

    aptForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const errEl = document.getElementById('apt-error-msg');
        errEl.textContent = '';

        const id = document.getElementById('apt-id').value;
        const vehSel = document.getElementById('apt-vehicle');
        const selOpt = vehSel.selectedOptions?.[0];
        const branches = state.contact?.branches || [];
        const branchId = document.getElementById('apt-branch').value || '';
        const branchObj = branches.find((b) => b.id === branchId);

        const payload = {
            status: document.getElementById('apt-status').value,
            appointmentType: document.getElementById('apt-type').value,
            clientName: document.getElementById('apt-client-name').value.trim(),
            clientPhone: document.getElementById('apt-client-phone').value.trim(),
            vehicleId: selOpt?.dataset?.id || '',
            vehicleTitle: selOpt?.dataset?.title || vehSel.value,
            vehiclePrice: selOpt?.dataset?.price || '',
            branchId,
            branchName: branchObj?.shortName || branchObj?.name || '',
            date: document.getElementById('apt-date').value,
            time: document.getElementById('apt-time').value,
            notes: document.getElementById('apt-notes').value.trim()
        };

        try {
            if (id) {
                service.updateAppointment(id, payload);
            } else {
                service.createAppointment({ ...payload, source: 'manual', allowOverride: true });
            }
            selectedDayStr = payload.date;
            const p = service.parsePlainDate(selectedDayStr);
            calViewYear = p.year;
            calViewMonth = p.month;
            aptDialog.close();
            refreshAppointmentsState('✓ Cita guardada en el calendario');
        } catch (err) {
            errEl.textContent = err.message || 'Error al guardar la cita.';
        }
    });

    // Configuración de Días Hábiles y Bloqueos
    const schedDialog = document.getElementById('schedule-dialog-admin');
    const orderedDows = [1, 2, 3, 4, 5, 6, 0];

    const renderTempBlockedDates = () => {
        const container = document.getElementById('sched-blocked-dates-list');
        if (tempBlockedDates.length === 0) {
            container.innerHTML = '<span class="hint">No hay fechas bloqueadas actualmente.</span>';
            return;
        }
        container.innerHTML = '';
        tempBlockedDates.sort().forEach((dStr) => {
            const chip = document.createElement('span');
            chip.className = 'blocked-date-chip';
            chip.innerHTML = `${escapeHTML(service.formatHumanDateEs(dStr, true))} <button type="button" data-unblock-date="${escapeHTML(dStr)}" aria-label="Quitar ${escapeHTML(dStr)}">&times;</button>`;
            container.appendChild(chip);
        });
        container.querySelectorAll('[data-unblock-date]').forEach((btn) => {
            btn.addEventListener('click', () => {
                tempBlockedDates = tempBlockedDates.filter((d) => d !== btn.dataset.unblockDate);
                renderTempBlockedDates();
            });
        });
    };

    document.getElementById('btn-open-schedule').addEventListener('click', () => {
        const sched = state.schedule || {};
        document.getElementById('sched-slot-duration').value = String(sched.slotDurationMinutes || 60);
        document.getElementById('sched-lead-time').value = String(sched.leadTimeMinutes ?? 30);

        const tbody = document.getElementById('sched-days-tbody');
        tbody.innerHTML = '';
        orderedDows.forEach((dow) => {
            const rule = sched.days?.[dow] || sched.days?.[String(dow)] || {
                enabled: dow !== 0,
                start: '09:00',
                end: '18:00',
                breakStart: '',
                breakEnd: ''
            };
            const tr = document.createElement('tr');
            tr.dataset.dow = String(dow);
            tr.innerHTML = `
                <td><strong>${service.DAYS_ES_LONG[dow]}</strong></td>
                <td><input type="checkbox" class="sched-day-enabled" ${rule.enabled ? 'checked' : ''} aria-label="${service.DAYS_ES_LONG[dow]} abierto"></td>
                <td><input type="time" class="sched-day-start" value="${escapeHTML(rule.start || '09:00')}"></td>
                <td><input type="time" class="sched-day-end" value="${escapeHTML(rule.end || '18:00')}"></td>
                <td><input type="time" class="sched-day-bstart" value="${escapeHTML(rule.breakStart || '')}"></td>
                <td><input type="time" class="sched-day-bend" value="${escapeHTML(rule.breakEnd || '')}"></td>
            `;
            tbody.appendChild(tr);
        });

        tempBlockedDates = [...(sched.blockedDates || [])];
        renderTempBlockedDates();
        schedDialog.showModal();
    });

    document.getElementById('btn-add-blocked-date').addEventListener('click', () => {
        const val = document.getElementById('sched-block-date-input').value;
        if (val && !tempBlockedDates.includes(val)) {
            tempBlockedDates.push(val);
            renderTempBlockedDates();
            document.getElementById('sched-block-date-input').value = '';
        }
    });

    document.getElementById('schedule-form-admin').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.schedule) state.schedule = { days: {}, blockedDates: [], blockedSlots: {} };
        state.schedule.slotDurationMinutes = Number(document.getElementById('sched-slot-duration').value) || 60;
        state.schedule.leadTimeMinutes = Number(document.getElementById('sched-lead-time').value) || 0;

        const daysObj = {};
        document.querySelectorAll('#sched-days-tbody tr').forEach((tr) => {
            const dow = tr.dataset.dow;
            daysObj[dow] = {
                enabled: tr.querySelector('.sched-day-enabled').checked,
                start: tr.querySelector('.sched-day-start').value || '09:00',
                end: tr.querySelector('.sched-day-end').value || '18:00',
                breakStart: tr.querySelector('.sched-day-bstart').value || '',
                breakEnd: tr.querySelector('.sched-day-bend').value || ''
            };
        });
        state.schedule.days = daysObj;
        state.schedule.blockedDates = [...tempBlockedDates];

        schedDialog.close();
        persistConfigAndRefresh('✓ Horarios hábiles y disponibilidad guardados');
    });

    // ==========================================
    // MÓDULO 3: SIMULADOR DE FINANCIAMIENTO
    // ==========================================
    const updateFinancingLivePreview = () => {
        const defaultDown = Number(document.getElementById('fin-default-down').value) || 30;
        const rate = Number(document.getElementById('fin-annual-rate').value) || 14.99;
        const term = Number(document.getElementById('fin-default-term').value) || 48;
        const samplePrice = 500000;
        const quote = service.calculateFinancingQuote(samplePrice, defaultDown, term, {
            defaultDownPaymentPercent: defaultDown,
            annualInterestRate: rate,
            defaultTermMonths: term,
            availableTerms: [term]
        });

        const previewEl = document.getElementById('fin-live-preview');
        if (previewEl) {
            previewEl.innerHTML = `
                <span>Ejemplo en vivo sobre un auto de <strong>$500,000 MXN</strong> (${defaultDown}% enganche = ${service.formatCurrencyMXN(quote.downPayment)} · ${term} meses · tasa ${rate}%):</span>
                <strong>${service.formatCurrencyMXN(quote.monthlyPayment)} MXN / mes</strong>
            `;
        }
    };

    const populateFinancingForm = () => {
        const fin = state.financing || {};
        document.getElementById('fin-min-down').value = fin.minDownPaymentPercent ?? 20;
        document.getElementById('fin-max-down').value = fin.maxDownPaymentPercent ?? 70;
        document.getElementById('fin-default-down').value = fin.defaultDownPaymentPercent ?? 30;
        document.getElementById('fin-annual-rate').value = fin.annualInterestRate ?? 14.99;

        const terms = Array.isArray(fin.availableTerms) ? fin.availableTerms.map(Number) : [12, 24, 36, 48, 60];
        document.querySelectorAll('#fin-terms-wrap input[type="checkbox"]').forEach((cb) => {
            cb.checked = terms.includes(Number(cb.value));
        });

        document.getElementById('fin-default-term').value = String(fin.defaultTermMonths || 48);
        document.getElementById('fin-banks').value = fin.partnerBanks || '';
        document.getElementById('fin-disclaimer').value = fin.legalDisclaimer || '';
        document.getElementById('fin-requirements').value = (fin.requirements || []).join('\n');

        updateFinancingLivePreview();
    };

    ['fin-default-down', 'fin-annual-rate', 'fin-default-term'].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', updateFinancingLivePreview);
        document.getElementById(id)?.addEventListener('change', updateFinancingLivePreview);
    });

    document.getElementById('form-financing-settings').addEventListener('submit', (e) => {
        e.preventDefault();
        const minDown = Math.max(5, Math.min(85, Number(document.getElementById('fin-min-down').value) || 20));
        const maxDown = Math.max(minDown + 5, Math.min(95, Number(document.getElementById('fin-max-down').value) || 70));
        let defDown = Number(document.getElementById('fin-default-down').value) || 30;
        defDown = Math.max(minDown, Math.min(maxDown, defDown));

        const checkedTerms = Array.from(
            document.querySelectorAll('#fin-terms-wrap input[type="checkbox"]:checked')
        )
            .map((cb) => Number(cb.value))
            .sort((a, b) => a - b);

        const availableTerms = checkedTerms.length > 0 ? checkedTerms : [12, 24, 36, 48, 60];
        let defaultTerm = Number(document.getElementById('fin-default-term').value) || 48;
        if (!availableTerms.includes(defaultTerm)) {
            defaultTerm = availableTerms[availableTerms.length - 1];
        }

        state.financing = {
            minDownPaymentPercent: minDown,
            maxDownPaymentPercent: maxDown,
            defaultDownPaymentPercent: defDown,
            annualInterestRate: Math.max(0, Number(document.getElementById('fin-annual-rate').value) || 14.99),
            availableTerms,
            defaultTermMonths: defaultTerm,
            partnerBanks: document.getElementById('fin-banks').value.trim(),
            legalDisclaimer: document.getElementById('fin-disclaimer').value.trim(),
            requirements: document
                .getElementById('fin-requirements')
                .value.split('\n')
                .map((r) => r.trim())
                .filter(Boolean)
        };

        persistConfigAndRefresh('✓ Parámetros del simulador financiero actualizados');
    });

    // ==========================================
    // MÓDULO 4: CONTACTO, WHATSAPP, HORARIOS Y SUCURSALES
    // ==========================================
    const updateWaLivePreview = () => {
        const rawWa = document.getElementById('cfg-whatsapp').value;
        const msg = document.getElementById('cfg-wa-message').value;
        const digits = service.normalizeWaNumber(rawWa);
        document.getElementById('wa-live-preview').textContent = `https://wa.me/${digits}`;
        document.getElementById('btn-test-wa').href = service.buildWaUrl(
            digits,
            msg || 'Hola, solicito informes de su inventario.'
        );
    };

    const populateContactForm = () => {
        const info = state.info || {};
        document.getElementById('cfg-whatsapp').value = info.whatsapp || '';
        document.getElementById('cfg-phone').value = info.phone || '';
        document.getElementById('cfg-secondary-phone').value = info.secondaryPhone || '';
        document.getElementById('cfg-email').value = info.email || '';
        document.getElementById('cfg-wa-message').value = info.whatsappMessage || '';

        document.getElementById('cfg-hours-week').value = info.hours?.weekdays || '';
        document.getElementById('cfg-hours-sat').value = info.hours?.saturday || '';
        document.getElementById('cfg-hours-sun').value = info.hours?.sunday || '';

        document.getElementById('cfg-short-address').value = info.shortAddress || '';
        document.getElementById('cfg-reference').value = info.referenceLocation || '';
        document.getElementById('cfg-address').value = info.address || '';
        document.getElementById('cfg-map-src').value = state.contact?.mapIframeSrc || '';

        const socials = info.socials || {};
        document.getElementById('cfg-social-fb').value = socials.facebook === '#' ? '' : socials.facebook || '';
        document.getElementById('cfg-social-ig').value = socials.instagram === '#' ? '' : socials.instagram || '';
        document.getElementById('cfg-social-tt').value = socials.tiktok === '#' ? '' : socials.tiktok || '';
        document.getElementById('cfg-social-maps').value = socials.maps === '#' ? '' : socials.maps || '';

        const sec = state.security || { pinEnabled: false, pin: '1234' };
        document.getElementById('cfg-pin-enabled').checked = Boolean(sec.pinEnabled);
        document.getElementById('cfg-pin-code').value = sec.pin || '1234';

        updateWaLivePreview();
    };

    document.getElementById('cfg-whatsapp').addEventListener('input', updateWaLivePreview);
    document.getElementById('cfg-wa-message').addEventListener('input', updateWaLivePreview);

    document.getElementById('form-contact-settings').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.info) state.info = {};
        if (!state.contact) state.contact = {};

        state.info.whatsapp = service.normalizeWaNumber(document.getElementById('cfg-whatsapp').value);
        state.info.phone = document.getElementById('cfg-phone').value.trim();
        state.info.secondaryPhone = document.getElementById('cfg-secondary-phone').value.trim();
        state.info.email = document.getElementById('cfg-email').value.trim();
        state.info.whatsappMessage = document.getElementById('cfg-wa-message').value.trim();

        state.info.hours = {
            weekdays: document.getElementById('cfg-hours-week').value.trim(),
            saturday: document.getElementById('cfg-hours-sat').value.trim(),
            sunday: document.getElementById('cfg-hours-sun').value.trim()
        };

        state.info.shortAddress = document.getElementById('cfg-short-address').value.trim();
        state.info.referenceLocation = document.getElementById('cfg-reference').value.trim();
        state.info.address = document.getElementById('cfg-address').value.trim();
        state.contact.mapIframeSrc = service.extractIframeSrc(document.getElementById('cfg-map-src').value);

        state.info.socials = {
            facebook: document.getElementById('cfg-social-fb').value.trim() || '#',
            instagram: document.getElementById('cfg-social-ig').value.trim() || '#',
            tiktok: document.getElementById('cfg-social-tt').value.trim() || '#',
            maps: document.getElementById('cfg-social-maps').value.trim() || '#'
        };

        const pinEnabled = document.getElementById('cfg-pin-enabled').checked;
        const pinVal = document.getElementById('cfg-pin-code').value.trim() || '1234';
        state.security = { pinEnabled, pin: pinVal };
        if (pinEnabled) setSessionUnlocked(true);

        persistConfigAndRefresh('✓ Contacto, WhatsApp y horarios actualizados');
    });

    // CRUD Sucursales
    const branchDialog = document.getElementById('branch-dialog-admin');

    const renderBranches = () => {
        const container = document.getElementById('branches-admin-list');
        const branches = state.contact?.branches || [];
        if (branches.length === 0) {
            container.innerHTML = `<div class="empty-state">Operando con la dirección principal. Agrega sucursales si el lote cuenta con varias ubicaciones físicas.</div>`;
            return;
        }
        container.innerHTML = '';
        branches.forEach((b, idx) => {
            const div = document.createElement('div');
            div.className = 'branch-admin-item';
            div.innerHTML = `
                <div>
                    <h3>${escapeHTML(b.name)} <span class="badge-pill">${escapeHTML(b.shortName)}</span></h3>
                    <p>📍 ${escapeHTML(b.address)}</p>
                    <p>📞 ${escapeHTML(b.phone || '—')} · 💬 WA: +${escapeHTML(service.normalizeWaNumber(b.whatsapp))}${b.hours ? ` · 🕒 ${escapeHTML(b.hours)}` : ''}</p>
                </div>
                <div class="row-actions">
                    <button type="button" class="icon-btn" data-edit-br="${idx}" aria-label="Editar ${escapeHTML(b.shortName)}">
                        <span class="material-symbols-outlined" aria-hidden="true">edit</span>
                    </button>
                    <button type="button" class="icon-btn danger" data-del-br="${idx}" aria-label="Eliminar ${escapeHTML(b.shortName)}">
                        <span class="material-symbols-outlined" aria-hidden="true">delete</span>
                    </button>
                </div>
            `;
            container.appendChild(div);
        });

        container.querySelectorAll('[data-edit-br]').forEach((btn) => {
            btn.addEventListener('click', () => openBranchDialog(Number(btn.dataset.editBr)));
        });
        container.querySelectorAll('[data-del-br]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.delBr);
                const target = state.contact.branches[idx];
                openConfirm('Eliminar sucursal', `¿Eliminar la sucursal "${target?.name}"?`, 'Eliminar', () => {
                    state.contact.branches.splice(idx, 1);
                    persistConfigAndRefresh('✓ Sucursal eliminada');
                });
            });
        });
    };

    const openBranchDialog = (index = -1) => {
        const isEdit = index >= 0 && state.contact?.branches?.[index];
        document.getElementById('br-index').value = String(index);
        const b = isEdit
            ? state.contact.branches[index]
            : {
                  shortName: '',
                  name: '',
                  whatsapp: state.info?.whatsapp || '',
                  phone: state.info?.phone || '',
                  hours: '',
                  address: '',
                  mapIframeSrc: ''
              };
        document.getElementById('br-short').value = b.shortName || '';
        document.getElementById('br-name').value = b.name || '';
        document.getElementById('br-wa').value = b.whatsapp || '';
        document.getElementById('br-phone').value = b.phone || '';
        document.getElementById('br-hours').value = b.hours || '';
        document.getElementById('br-address').value = b.address || '';
        document.getElementById('br-map').value = b.mapIframeSrc || '';
        branchDialog.showModal();
    };

    document.getElementById('btn-add-branch').addEventListener('click', () => openBranchDialog(-1));
    document.getElementById('branch-form-admin').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!state.contact) state.contact = {};
        if (!Array.isArray(state.contact.branches)) state.contact.branches = [];

        const idx = Number(document.getElementById('br-index').value);
        const shortName = document.getElementById('br-short').value.trim();
        const payload = {
            id: shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || `sede-${Date.now()}`,
            shortName,
            name: document.getElementById('br-name').value.trim(),
            whatsapp: service.normalizeWaNumber(document.getElementById('br-wa').value),
            phone: document.getElementById('br-phone').value.trim(),
            hours: document.getElementById('br-hours').value.trim(),
            address: document.getElementById('br-address').value.trim(),
            mapIframeSrc: service.extractIframeSrc(document.getElementById('br-map').value)
        };
        if (idx >= 0 && state.contact.branches[idx]) state.contact.branches[idx] = payload;
        else state.contact.branches.push(payload);

        branchDialog.close();
        persistConfigAndRefresh('✓ Sucursal guardada');
    });

    // ==========================================
    // EXPORTAR CONFIG-V2.JS & RESTAURAR ORIGINAL
    // ==========================================
    document.getElementById('btn-export-config').addEventListener('click', () => {
        const jsContent = service.exportAsJsFile(state);
        const blob = new Blob([jsContent], { type: 'application/javascript;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'config-v2.js';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        notifySaved('✓ Archivo config-v2.js descargado');
    });

    document.getElementById('btn-reset-defaults').addEventListener('click', () => {
        openConfirm(
            'Restaurar configuración original',
            'Se descartarán los cambios guardados en este navegador y se restaurará el inventario y configuración base de config-v2.js.',
            'Restaurar Original',
            () => {
                state = service.resetConfig();
                renderAll();
                notifySaved('✓ Configuración restaurada al original');
            }
        );
    });

    window.addEventListener('storage', (e) => {
        if (e.key === service.APPOINTMENTS_STORAGE_KEY) {
            refreshAppointmentsState('🔔 Nueva cita recibida');
        } else if (e.key === service.STORAGE_KEY) {
            state = service.getConfig();
            renderAll();
        }
    });

    const renderAll = () => {
        appointments = service.getAppointments();
        applyLockScreenState();
        renderHeaderAndKpis();
        renderInventoryTable();
        renderCalendarSection();
        populateFinancingForm();
        populateContactForm();
        renderBranches();
    };

    renderAll();
});
