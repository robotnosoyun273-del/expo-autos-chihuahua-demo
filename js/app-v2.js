/**
 * Motor Interactivo — Landing Lotes de Autos Seminuevos (app-v2.js)
 * Conecta index.html con window.DealerDataService, gestiona filtros en tiempo real,
 * modal nativo <dialog> con URL compartible (?auto=id), simulador de amortización,
 * formulario de Toma a Cuenta y calendario en vivo de Pruebas de Manejo.
 */
document.addEventListener('DOMContentLoaded', () => {
    const service = window.DealerDataService;
    if (!service) {
        console.error('DealerDataService no disponible.');
        return;
    }

    let config = service.getConfig();
    let heroTimer = null;

    // Estado de filtros del catálogo
    const filterState = {
        search: '',
        bodyType: 'all',
        maxPrice: 0,
        transmission: 'all',
        sort: 'featured'
    };

    // Estado del simulador financiero
    let simSelectedVehicleId = '';
    let simDownPct = Number(config.financing?.defaultDownPaymentPercent) || 30;
    let simTermMonths = Number(config.financing?.defaultTermMonths) || 48;

    // Estado de ficha técnica modal (?auto=id)
    let activeModalVehicle = null;

    // Estado de sucursales en mapa
    let activeBranchIndex = 0;

    // ==========================================
    // HELPERS
    // ==========================================
    const escapeHTML = (str) => {
        const div = document.createElement('div');
        div.textContent = String(str ?? '');
        return div.innerHTML;
    };

    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el && value !== undefined && value !== null) el.textContent = value;
    };

    const attachLightDismissFallback = (dlg) => {
        if (!dlg) return;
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
    };

    /**
     * Renderizado flexible de logotipo:
     * 1) PNG/WebP (logoWhite para fondo oscuro, logo para fondo claro)
     * 2) SVG inline (logoSvgLight / logoSvg)
     * 3) Tipografía estilizada con info.name
     */
    const buildFlexibleLogoHTML = (info, variant = 'lightBg') => {
        const name = info?.name || 'AutoGalería Seminuevos';
        const isDarkBg = variant === 'darkBg';
        const imgSrc = isDarkBg ? info?.logoWhite || info?.logo : info?.logo || info?.logoWhite;

        if (imgSrc) {
            return `<img src="${escapeHTML(imgSrc)}" alt="${escapeHTML(name)}">`;
        }

        const rawSvg = isDarkBg ? info?.logoSvgLight || info?.logoSvg : info?.logoSvg || info?.logoSvgLight;
        if (rawSvg && rawSvg.trim().startsWith('<svg')) {
            return rawSvg;
        }

        const words = name.trim().split(/\s+/);
        const first = words[0] || name;
        const rest = words.slice(1).join(' ') || 'SEMINUEVOS';
        return `
            <span class="brand-text-fallback">
                <span class="brand-main">${escapeHTML(first)}</span>
                <span class="brand-sub">${escapeHTML(rest)}</span>
            </span>
        `;
    };

    // ==========================================
    // THEME INJECTION
    // ==========================================
    const applyThemeVariables = (cfg) => {
        const root = document.documentElement;
        const c = cfg.theme?.colors || {};
        if (c.primary) root.style.setProperty('--primary', c.primary);
        if (c.primaryHover) root.style.setProperty('--primary-hover', c.primaryHover);
        if (c.accent) root.style.setProperty('--accent', c.accent);
        if (c.dark) root.style.setProperty('--dark', c.dark);
        if (c.darkElevated) root.style.setProperty('--dark-elevated', c.darkElevated);
        if (c.surface) root.style.setProperty('--surface', c.surface);
        if (c.bg) root.style.setProperty('--bg', c.bg);
        if (c.text) root.style.setProperty('--text', c.text);
        if (c.textMuted) root.style.setProperty('--text-muted', c.textMuted);
        if (c.whatsapp) root.style.setProperty('--whatsapp', c.whatsapp);

        if (cfg.theme?.fonts?.heading) root.style.setProperty('--font-heading', cfg.theme.fonts.heading);
        if (cfg.theme?.fonts?.body) root.style.setProperty('--font-body', cfg.theme.fonts.body);
    };

    // ==========================================
    // NAVBAR & MOBILE DRAWER
    // ==========================================
    const siteHeader = document.getElementById('site-header');
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenuIcon = document.getElementById('mobile-menu-icon');
    const mobileNavDrawer = document.getElementById('mobile-nav-drawer');

    const closeMobileMenu = () => {
        if (!mobileNavDrawer) return;
        mobileNavDrawer.hidden = true;
        if (mobileMenuIcon) mobileMenuIcon.textContent = 'menu';
        if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'false');
    };

    mobileMenuBtn?.addEventListener('click', () => {
        const willOpen = mobileNavDrawer.hidden;
        mobileNavDrawer.hidden = !willOpen;
        if (mobileMenuIcon) mobileMenuIcon.textContent = willOpen ? 'close' : 'menu';
        mobileMenuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    document.getElementById('mobile-book-btn')?.addEventListener('click', closeMobileMenu);

    window.addEventListener(
        'scroll',
        () => {
            if (siteHeader) {
                siteHeader.classList.toggle('is-scrolled', window.scrollY > 24);
            }
        },
        { passive: true }
    );

    // ==========================================
    // CATALOG FILTERING & VEHICLE CARDS
    // ==========================================
    const statusLabelMap = {
        available: 'Disponible',
        reserved: 'Apartado',
        sold: 'Vendido'
    };

    const getFilteredInventory = () => {
        const list = Array.isArray(config.inventory) ? [...config.inventory] : [];
        const q = filterState.search.trim().toLowerCase();

        const filtered = list.filter((v) => {
            if (filterState.bodyType !== 'all' && v.bodyType !== filterState.bodyType) {
                return false;
            }
            if (filterState.maxPrice > 0 && Number(v.price) > filterState.maxPrice) {
                return false;
            }
            if (filterState.transmission !== 'all') {
                const tr = (v.transmission || '').toLowerCase();
                const target = filterState.transmission.toLowerCase();
                if (target === 'automática') {
                    if (!tr.includes('autom') && !tr.includes('dsg') && !tr.includes('tiptronic') && !tr.includes('steptronic')) {
                        return false;
                    }
                } else if (target === 'manual') {
                    if (!tr.includes('manual') && !tr.includes('estándar') && !tr.includes('estandar')) {
                        return false;
                    }
                } else if (!tr.includes(target)) {
                    return false;
                }
            }
            if (q) {
                const hay = `${v.make} ${v.model} ${v.version || ''} ${v.year} ${v.bodyType || ''} ${v.badge || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        filtered.sort((a, b) => {
            // Sold units naturally sink below available/reserved in default featured view
            if (filterState.sort === 'price-asc') return Number(a.price) - Number(b.price);
            if (filterState.sort === 'price-desc') return Number(b.price) - Number(a.price);
            if (filterState.sort === 'year-desc') return Number(b.year) - Number(a.year);
            const statusWeight = (s) => (s === 'sold' ? 2 : s === 'reserved' ? 1 : 0);
            const sw = statusWeight(a.status) - statusWeight(b.status);
            if (sw !== 0) return sw;
            return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
        });

        return filtered;
    };

    const syncFilterControlsUI = () => {
        const cfSearch = document.getElementById('cf-search');
        const cfPrice = document.getElementById('cf-price');
        const cfTrans = document.getElementById('cf-transmission');
        const cfSort = document.getElementById('cf-sort');
        const resetBtn = document.getElementById('cf-reset-btn');

        if (cfSearch && cfSearch.value !== filterState.search) cfSearch.value = filterState.search;
        if (cfPrice) cfPrice.value = String(filterState.maxPrice);
        if (cfTrans) cfTrans.value = filterState.transmission;
        if (cfSort) cfSort.value = filterState.sort;

        document.querySelectorAll('#catalog-body-tabs .body-tab').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.body === filterState.bodyType);
        });

        document.querySelectorAll('#brands-chips-row .brand-chip-btn').forEach((chip) => {
            chip.classList.toggle(
                'active',
                filterState.search.trim().toLowerCase() === chip.dataset.brand.toLowerCase()
            );
        });

        const isDirty =
            filterState.search.trim() !== '' ||
            filterState.bodyType !== 'all' ||
            filterState.maxPrice > 0 ||
            filterState.transmission !== 'all';
        if (resetBtn) resetBtn.hidden = !isDirty;
    };

    const renderCatalog = () => {
        syncFilterControlsUI();
        const filtered = getFilteredInventory();
        setText('catalog-results-count', String(filtered.length));

        const grid = document.getElementById('vehicles-grid');
        if (!grid) return;

        if (filtered.length === 0) {
            grid.innerHTML = `
                <div class="catalog-empty-box">
                    <h3>No encontramos vehículos con esos filtros</h3>
                    <p>Prueba ampliando el rango de precio o restableciendo la búsqueda para ver todo el inventario.</p>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-empty-reset">Ver todo el inventario</button>
                </div>
            `;
            document.getElementById('btn-empty-reset')?.addEventListener('click', resetCatalogFilters);
            return;
        }

        grid.innerHTML = '';
        filtered.forEach((v) => {
            const quote = service.calculateFinancingQuote(v.price, null, null, config.financing);
            const priceFmt = service.formatCurrencyMXN(v.price);
            const monthlyFmt = service.formatCurrencyMXN(quote.monthlyPayment);
            const kmFmt = service.formatMileageKm(v.mileage);
            const waUrl = service.buildVehicleWhatsAppUrl(v, config, 'reserve');

            const isSold = v.status === 'sold';
            const isReserved = v.status === 'reserved';

            const ribbonHTML = isSold
                ? `<span class="vc-status-ribbon sold">VENDIDO</span>`
                : isReserved
                ? `<span class="vc-status-ribbon reserved">APARTADO</span>`
                : '';

            const card = document.createElement('article');
            card.className = `vehicle-card${isSold ? ' is-sold' : ''}`;
            card.innerHTML = `
                <div class="vc-media" data-open-vehicle="${escapeHTML(v.id)}">
                    <img src="${escapeHTML(v.image)}" alt="${escapeHTML(`${v.make} ${v.model} ${v.year}`)}" loading="lazy">
                    <div class="vc-top-badges">
                        <span class="vc-promo-badge">${escapeHTML(v.badge || 'Certificado')}</span>
                        <span class="vc-year-pill">${escapeHTML(v.year)}</span>
                    </div>
                    ${ribbonHTML}
                </div>

                <div class="vc-body">
                    <div>
                        <div class="vc-title-row">
                            <h3 class="vc-title" data-open-vehicle="${escapeHTML(v.id)}">${escapeHTML(v.make)} ${escapeHTML(v.model)}</h3>
                            <span class="vc-bodytype">${escapeHTML(v.bodyType || 'Auto')}</span>
                        </div>
                        <p class="vc-version">${escapeHTML(v.version || '')}</p>
                    </div>

                    <div class="vc-specs-strip">
                        <div class="vc-spec-item" title="Kilometraje">
                            <span class="material-symbols-outlined" aria-hidden="true">speed</span>
                            <span>${escapeHTML(kmFmt)}</span>
                        </div>
                        <div class="vc-spec-item" title="Transmisión">
                            <span class="material-symbols-outlined" aria-hidden="true">settings</span>
                            <span>${escapeHTML(v.transmission || 'Automática')}</span>
                        </div>
                        <div class="vc-spec-item" title="Combustible">
                            <span class="material-symbols-outlined" aria-hidden="true">local_gas_station</span>
                            <span>${escapeHTML(v.fuel || 'Gasolina')}</span>
                        </div>
                    </div>

                    <div class="vc-pricing-row">
                        <div>
                            <span class="vc-price-label">Precio de Contado</span>
                            <strong class="vc-price-amount">${escapeHTML(priceFmt)}</strong>
                        </div>
                        <div class="vc-monthly-tag">
                            <small>Financiamiento</small>
                            <strong>Desde ${escapeHTML(monthlyFmt)}/mes</strong>
                        </div>
                    </div>

                    <div class="vc-actions">
                        <button type="button" class="btn btn-outline-dark btn-sm" data-open-vehicle="${escapeHTML(v.id)}">
                            <span>Ver Ficha</span>
                        </button>
                        ${
                            isSold
                                ? `<button type="button" class="btn btn-ghost-dark btn-sm" data-open-vehicle="${escapeHTML(v.id)}">Ver Detalles</button>`
                                : `<a href="${escapeHTML(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
                                       <span>${isReserved ? 'Consultar' : 'Apartar'}</span>
                                   </a>`
                        }
                    </div>
                </div>
            `;
            grid.appendChild(card);
        });

        grid.querySelectorAll('[data-open-vehicle]').forEach((el) => {
            el.addEventListener('click', () => openVehicleModal(el.dataset.openVehicle, true));
        });
    };

    const resetCatalogFilters = () => {
        filterState.search = '';
        filterState.bodyType = 'all';
        filterState.maxPrice = 0;
        filterState.transmission = 'all';
        filterState.sort = 'featured';
        const qsKeyword = document.getElementById('qs-keyword');
        const qsBody = document.getElementById('qs-body');
        const qsPrice = document.getElementById('qs-max-price');
        if (qsKeyword) qsKeyword.value = '';
        if (qsBody) qsBody.value = 'all';
        if (qsPrice) qsPrice.value = '0';
        renderCatalog();
    };

    // Eventos del buscador rápido en Hero y barra de catálogo
    document.getElementById('hero-search-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        filterState.search = document.getElementById('qs-keyword')?.value || '';
        filterState.bodyType = document.getElementById('qs-body')?.value || 'all';
        filterState.maxPrice = Number(document.getElementById('qs-max-price')?.value) || 0;
        renderCatalog();
        document.getElementById('inventario')?.scrollIntoView({ behavior: 'smooth' });
    });

    document.querySelectorAll('#catalog-body-tabs .body-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
            filterState.bodyType = btn.dataset.body || 'all';
            renderCatalog();
        });
    });

    document.getElementById('cf-search')?.addEventListener('input', (e) => {
        filterState.search = e.target.value || '';
        renderCatalog();
    });

    document.getElementById('cf-price')?.addEventListener('change', (e) => {
        filterState.maxPrice = Number(e.target.value) || 0;
        renderCatalog();
    });

    document.getElementById('cf-transmission')?.addEventListener('change', (e) => {
        filterState.transmission = e.target.value || 'all';
        renderCatalog();
    });

    document.getElementById('cf-sort')?.addEventListener('change', (e) => {
        filterState.sort = e.target.value || 'featured';
        renderCatalog();
    });

    document.getElementById('cf-reset-btn')?.addEventListener('click', resetCatalogFilters);

    // ==========================================
    // MODAL DE FICHA TÉCNICA CON URL COMPARTIBLE (?auto=id)
    // ==========================================
    const vehicleDialog = document.getElementById('vehicle-detail-dialog');
    attachLightDismissFallback(vehicleDialog);

    const clearAutoUrlParam = () => {
        try {
            const url = new URL(window.location.href);
            if (url.searchParams.has('auto') || url.hash.startsWith('#auto-')) {
                url.searchParams.delete('auto');
                if (url.hash.startsWith('#auto-')) url.hash = '';
                const nextSearch = url.searchParams.toString();
                const cleanUrl = url.pathname + (nextSearch ? `?${nextSearch}` : '') + url.hash;
                window.history.replaceState(null, '', cleanUrl);
            }
        } catch (_) {}
    };

    vehicleDialog?.addEventListener('close', () => {
        activeModalVehicle = null;
        clearAutoUrlParam();
    });

    document.getElementById('vd-close-btn')?.addEventListener('click', () => {
        vehicleDialog?.close();
    });

    const openVehicleModal = (vehicleId, syncUrl = true) => {
        const v = (config.inventory || []).find((item) => item.id === vehicleId);
        if (!v || !vehicleDialog) return;

        activeModalVehicle = v;

        if (syncUrl) {
            try {
                window.history.replaceState(null, '', `?auto=${encodeURIComponent(v.id)}`);
            } catch (_) {}
        }

        const statusPill = document.getElementById('vd-status-pill');
        if (statusPill) {
            statusPill.className = `vd-status-pill ${v.status || 'available'}`;
            statusPill.textContent = statusLabelMap[v.status] || 'Disponible';
        }
        setText('vd-promo-badge', v.badge || '');
        setText('vd-title', `${v.make} ${v.model} (${v.year})`);
        setText('vd-subtitle', `${v.version || ''} · ${v.bodyType || 'Seminuevo'}`);

        // Galería
        const photos = Array.isArray(v.gallery) && v.gallery.length > 0 ? v.gallery : [v.image];
        const mainPhoto = document.getElementById('vd-main-photo');
        const ribbon = document.getElementById('vd-photo-ribbon');
        const thumbsRow = document.getElementById('vd-thumbs-row');

        if (mainPhoto) {
            mainPhoto.src = photos[0];
            mainPhoto.alt = `${v.make} ${v.model} ${v.year}`;
        }

        if (ribbon) {
            if (v.status === 'sold') {
                ribbon.hidden = false;
                ribbon.textContent = 'UNIDAD VENDIDA';
                ribbon.style.background = '#DC2626';
            } else if (v.status === 'reserved') {
                ribbon.hidden = false;
                ribbon.textContent = 'UNIDAD APARTADA';
                ribbon.style.background = '#D97706';
            } else {
                ribbon.hidden = true;
            }
        }

        if (thumbsRow) {
            thumbsRow.innerHTML = '';
            if (photos.length > 1) {
                photos.forEach((src, idx) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = `vd-thumb-btn${idx === 0 ? ' active' : ''}`;
                    btn.innerHTML = `<img src="${escapeHTML(src)}" alt="Vista ${idx + 1}">`;
                    btn.addEventListener('click', () => {
                        if (mainPhoto) mainPhoto.src = src;
                        thumbsRow.querySelectorAll('.vd-thumb-btn').forEach((b) => b.classList.remove('active'));
                        btn.classList.add('active');
                    });
                    thumbsRow.appendChild(btn);
                });
            }
        }

        // Precio y mensualidad
        const quote = service.calculateFinancingQuote(v.price, null, null, config.financing);
        setText('vd-price-value', service.formatCurrencyMXN(v.price));
        setText('vd-monthly-value', `Desde ${service.formatCurrencyMXN(quote.monthlyPayment)} / mes`);
        setText(
            'vd-monthly-hint',
            `Con ${quote.downPaymentPercent}% de enganche (${service.formatCurrencyMXN(quote.downPayment)}) a ${quote.termMonths} meses`
        );

        // CTAs
        const waBtn = document.getElementById('vd-wa-reserve-btn');
        const waText = document.getElementById('vd-wa-reserve-text');
        if (waBtn) {
            waBtn.href = service.buildVehicleWhatsAppUrl(v, config, 'reserve');
        }
        if (waText) {
            waText.textContent =
                v.status === 'sold'
                    ? 'Preguntar por Unidad Similar en WhatsApp'
                    : 'Apartar / Cotizar por WhatsApp';
        }

        // Quick specs
        const quickSpecs = document.getElementById('vd-quick-specs');
        if (quickSpecs) {
            quickSpecs.innerHTML = `
                <div class="vd-qspec"><small>Kilometraje</small><strong>${escapeHTML(service.formatMileageKm(v.mileage))}</strong></div>
                <div class="vd-qspec"><small>Transmisión</small><strong>${escapeHTML(v.transmission || 'Automática')}</strong></div>
                <div class="vd-qspec"><small>Motor</small><strong>${escapeHTML(v.engine || 'Certificado')}</strong></div>
                <div class="vd-qspec"><small>Tracción / Comb.</small><strong>${escapeHTML([v.traction, v.fuel].filter(Boolean).join(' · '))}</strong></div>
            `;
        }

        // Tabla de especificaciones y papeles
        const specsTable = document.getElementById('vd-specs-table');
        if (specsTable) {
            const rows = [
                ['Facturación', v.specs?.factura || 'Verificada'],
                ['Propietarios', v.specs?.duenos || 'Documentación en regla'],
                ['Garantía', v.specs?.garantia || 'Por escrito'],
                ['Color Exterior', v.colorExterior || '—'],
                ['Vestiduras / Interior', v.colorInterior || '—'],
                ['Potencia / Desempeño', v.specs?.potencia || v.engine || '—'],
                ['Rines', v.specs?.rines || 'Originales']
            ];
            specsTable.innerHTML = rows
                .map(
                    ([label, val]) =>
                        `<div class="vd-spec-row"><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(val)}</dd></div>`
                )
                .join('');
        }

        // Checklist de equipamiento
        const featList = document.getElementById('vd-features-list');
        if (featList) {
            const feats =
                Array.isArray(v.features) && v.features.length > 0
                    ? v.features
                    : [
                          'Inspección mecánica certificada',
                          'Dictamen legal REPUVE al corriente',
                          'Disponible para prueba de manejo'
                      ];
            featList.innerHTML = feats.map((f) => `<li><span>${escapeHTML(f)}</span></li>`).join('');
        }

        setText('vd-copy-link-text', 'Copiar enlace');
        if (!vehicleDialog.open) {
            vehicleDialog.showModal();
        }
    };

    // Copiar enlace directo compartible
    document.getElementById('vd-copy-link-btn')?.addEventListener('click', async () => {
        if (!activeModalVehicle) return;
        const shareUrl = (() => {
            const u = new URL(window.location.href);
            u.searchParams.set('auto', activeModalVehicle.id);
            u.hash = '';
            return u.toString();
        })();
        try {
            await navigator.clipboard.writeText(shareUrl);
            setText('vd-copy-link-text', '¡Enlace copiado!');
            setTimeout(() => setText('vd-copy-link-text', 'Copiar enlace'), 2200);
        } catch (_) {
            window.prompt('Copia este enlace directo del vehículo:', shareUrl);
        }
    });

    // Pasar del Modal al Simulador preseleccionando el auto
    document.getElementById('vd-btn-calc-finance')?.addEventListener('click', () => {
        if (!activeModalVehicle) return;
        const targetId = activeModalVehicle.id;
        vehicleDialog?.close();
        simSelectedVehicleId = targetId;
        renderSimulator();
        document.getElementById('simulador')?.scrollIntoView({ behavior: 'smooth' });
    });

    // Pasar del Modal a Agendar Prueba de Manejo preseleccionando el auto
    document.getElementById('vd-btn-book-drive')?.addEventListener('click', () => {
        if (!activeModalVehicle) return;
        const targetId = activeModalVehicle.id;
        vehicleDialog?.close();
        const bkSelect = document.getElementById('bk-vehicle');
        if (bkSelect && [...bkSelect.options].some((o) => o.value === targetId)) {
            bkSelect.value = targetId;
        }
        document.getElementById('citas')?.scrollIntoView({ behavior: 'smooth' });
    });

    const checkInitialVehicleDeepLink = () => {
        try {
            const params = new URLSearchParams(window.location.search);
            let autoId = params.get('auto') || '';
            if (!autoId && window.location.hash.startsWith('#auto-')) {
                autoId = decodeURIComponent(window.location.hash.replace('#auto-', ''));
            }
            if (autoId) {
                openVehicleModal(autoId, true);
            }
        } catch (_) {}
    };

    // ==========================================
    // SIMULADOR DE FINANCIAMIENTO INTERACTIVO
    // ==========================================
    const getFinanceableVehicles = () => {
        const all = config.inventory || [];
        const nonSold = all.filter((v) => v.status !== 'sold');
        return nonSold.length > 0 ? nonSold : all;
    };

    const renderSimulator = () => {
        const fin = config.financing || {};
        const minPct = Number(fin.minDownPaymentPercent) || 20;
        const maxPct = Number(fin.maxDownPaymentPercent) || 70;
        const terms =
            Array.isArray(fin.availableTerms) && fin.availableTerms.length > 0
                ? fin.availableTerms.map(Number).filter((n) => n > 0)
                : [12, 24, 36, 48, 60];

        if (simDownPct < minPct) simDownPct = minPct;
        if (simDownPct > maxPct) simDownPct = maxPct;
        if (!terms.includes(simTermMonths)) {
            simTermMonths = terms.includes(Number(fin.defaultTermMonths))
                ? Number(fin.defaultTermMonths)
                : terms[terms.length - 1];
        }

        const vehicles = getFinanceableVehicles();
        if (!vehicles.some((v) => v.id === simSelectedVehicleId)) {
            simSelectedVehicleId = vehicles[0]?.id || '';
        }

        const simSelect = document.getElementById('sim-vehicle-select');
        if (simSelect) {
            simSelect.innerHTML = '';
            vehicles.forEach((v) => {
                const opt = document.createElement('option');
                opt.value = v.id;
                opt.textContent = `${v.make} ${v.model} ${v.version || ''} (${v.year}) — ${service.formatCurrencyMXN(v.price)} MXN`;
                simSelect.appendChild(opt);
            });
            simSelect.value = simSelectedVehicleId;
        }

        const slider = document.getElementById('sim-down-slider');
        if (slider) {
            slider.min = String(minPct);
            slider.max = String(maxPct);
            slider.value = String(simDownPct);
        }
        setText('sim-min-pct-mark', `${minPct}% mín.`);
        setText('sim-max-pct-mark', `${maxPct}% máx.`);

        const termsGrid = document.getElementById('sim-terms-grid');
        if (termsGrid) {
            termsGrid.innerHTML = '';
            terms.forEach((m) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `sim-term-btn${m === simTermMonths ? ' active' : ''}`;
                btn.textContent = `${m} meses`;
                btn.addEventListener('click', () => {
                    simTermMonths = m;
                    renderSimulatorCalculations();
                    termsGrid.querySelectorAll('.sim-term-btn').forEach((b) => b.classList.remove('active'));
                    btn.classList.add('active');
                });
                termsGrid.appendChild(btn);
            });
        }

        const reqList = document.getElementById('sim-requirements-list');
        if (reqList) {
            const reqs =
                Array.isArray(fin.requirements) && fin.requirements.length > 0
                    ? fin.requirements
                    : [
                          'Identificación oficial vigente',
                          'Comprobante de domicilio reciente',
                          '3 últimos meses de ingresos',
                          'Solicitud de crédito firmada'
                      ];
            reqList.innerHTML = reqs.map((r) => `<li>${escapeHTML(r)}</li>`).join('');
        }

        setText(
            'sim-banks-subtitle',
            `Enganche desde el ${minPct}% y plazos flexibles con ${fin.partnerBanks || 'bancos aliados'}.`
        );
        setText('sim-out-banks', `Instituciones aliadas: ${fin.partnerBanks || 'BBVA · Scotiabank · Banorte'}`);
        setText('sim-out-disclaimer', fin.legalDisclaimer || '');

        renderSimulatorCalculations();
    };

    const renderSimulatorCalculations = () => {
        const vehicles = getFinanceableVehicles();
        const activeVeh = vehicles.find((v) => v.id === simSelectedVehicleId) || vehicles[0];
        if (!activeVeh) return;

        const quote = service.calculateFinancingQuote(
            activeVeh.price,
            simDownPct,
            simTermMonths,
            config.financing
        );

        setText('sim-down-pct-label', `${quote.downPaymentPercent}%`);
        setText('sim-down-mxn-label', `(${service.formatCurrencyMXN(quote.downPayment)} MXN)`);

        const thumb = document.getElementById('sim-vehicle-thumb');
        if (thumb) {
            thumb.src = activeVeh.image;
            thumb.alt = `${activeVeh.make} ${activeVeh.model}`;
        }
        setText('sim-vehicle-title', `${activeVeh.make} ${activeVeh.model} ${activeVeh.version || ''}`);
        setText('sim-vehicle-meta', `Modelo ${activeVeh.year} · ${service.formatMileageKm(activeVeh.mileage)}`);

        setText('sim-out-price', `${service.formatCurrencyMXN(quote.price)} MXN`);
        setText('sim-out-down-label', `Enganche (${quote.downPaymentPercent}%)`);
        setText('sim-out-down', `${service.formatCurrencyMXN(quote.downPayment)} MXN`);
        setText('sim-out-financed', `${service.formatCurrencyMXN(quote.amountToFinance)} MXN`);
        setText('sim-out-rate', `${quote.termMonths} meses · Tasa ref. ${quote.annualInterestRate}%`);
        setText('sim-out-monthly', service.formatCurrencyMXN(quote.monthlyPayment));

        const waCta = document.getElementById('sim-wa-cta');
        if (waCta) {
            waCta.href = service.buildFinancingWhatsAppUrl(activeVeh, quote, config);
        }
    };

    document.getElementById('sim-vehicle-select')?.addEventListener('change', (e) => {
        simSelectedVehicleId = e.target.value;
        renderSimulatorCalculations();
    });

    document.getElementById('sim-down-slider')?.addEventListener('input', (e) => {
        simDownPct = Number(e.target.value);
        renderSimulatorCalculations();
    });

    // ==========================================
    // FORMULARIO TOMA A CUENTA / VENDE TU AUTO
    // ==========================================
    document.getElementById('tradein-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const payload = {
            makeModel: document.getElementById('tr-make-model')?.value?.trim() || '',
            year: document.getElementById('tr-year')?.value?.trim() || '',
            mileage: document.getElementById('tr-mileage')?.value?.trim() || '',
            intent: document.getElementById('tr-intent')?.value || 'Toma a cuenta',
            condition: document.getElementById('tr-condition')?.value?.trim() || '',
            name: document.getElementById('tr-name')?.value?.trim() || '',
            phone: document.getElementById('tr-phone')?.value?.trim() || ''
        };
        const waUrl = service.buildTradeInWhatsAppUrl(payload, config);
        window.open(waUrl, '_blank', 'noopener,noreferrer');
    });

    // ==========================================
    // CALENDARIO EN VIVO DE PRUEBAS DE MANEJO (#citas)
    // ==========================================
    const createTestDriveCalendarController = () => {
        const prevBtn = document.getElementById('cal-prev-month');
        const nextBtn = document.getElementById('cal-next-month');
        const monthLabel = document.getElementById('cal-month-label');
        const daysGrid = document.getElementById('cal-days-grid');
        const slotsLabel = document.getElementById('cal-slots-label');
        const slotsGrid = document.getElementById('cal-slots-grid');
        const selectionPill = document.getElementById('bk-selection-pill');

        const todayStr = service.getTodayDateStr();
        const todayParts = service.parsePlainDate(todayStr);

        let branchId = '';
        let selectedDate = service.findNextAvailableDate(todayStr, 45, '');
        let selParts = service.parsePlainDate(selectedDate);
        let viewYear = selParts.year;
        let viewMonth = selParts.month;
        let selectedTime = '';

        const updateSummaryPill = () => {
            if (!selectionPill) return;
            if (selectedDate && selectedTime) {
                selectionPill.textContent = `📅 ${service.formatHumanDateEs(selectedDate, true)} · ⏰ ${service.formatTime12h(selectedTime)}`;
            } else {
                selectionPill.textContent = 'Selecciona un día y horario disponible';
            }
        };

        const renderSlots = () => {
            if (!slotsGrid) return;
            const info = service.getDaySlots(selectedDate, { branchId });
            if (slotsLabel) {
                slotsLabel.textContent = `Horarios libres el ${service.formatHumanDateEs(selectedDate, true)}:`;
            }

            if (info.closed || info.slots.length === 0) {
                selectedTime = '';
                slotsGrid.innerHTML = `<div class="cal-empty-slots">Este día no cuenta con citas disponibles. Selecciona otra fecha.</div>`;
                updateSummaryPill();
                return;
            }

            const visibleSlots = info.slots.filter((s) => s.status !== 'past');
            if (visibleSlots.length === 0) {
                selectedTime = '';
                slotsGrid.innerHTML = `<div class="cal-empty-slots">Los horarios de hoy ya concluyeron. Elige el siguiente día hábil.</div>`;
                updateSummaryPill();
                return;
            }

            const stillOpen = visibleSlots.find((s) => s.time === selectedTime && s.available);
            if (!stillOpen) {
                const firstOpen = visibleSlots.find((s) => s.available);
                selectedTime = firstOpen ? firstOpen.time : '';
            }

            slotsGrid.innerHTML = '';
            visibleSlots.forEach((slot) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `slot-chip-btn${slot.time === selectedTime ? ' is-selected' : ''}`;
                btn.disabled = !slot.available;
                btn.textContent = slot.available ? slot.label : `${slot.label} · Ocupado`;
                btn.setAttribute('aria-pressed', slot.time === selectedTime ? 'true' : 'false');
                if (slot.available) {
                    btn.addEventListener('click', () => {
                        selectedTime = slot.time;
                        renderSlots();
                    });
                }
                slotsGrid.appendChild(btn);
            });

            updateSummaryPill();
        };

        const renderMonth = () => {
            if (!daysGrid || !monthLabel) return;
            monthLabel.textContent = `${service.MONTHS_ES_LONG[viewMonth - 1]} ${viewYear}`;

            if (prevBtn) {
                prevBtn.disabled =
                    viewYear < todayParts.year ||
                    (viewYear === todayParts.year && viewMonth <= todayParts.month);
            }

            const firstDateStr = service.formatPlainDate({ year: viewYear, month: viewMonth, day: 1 });
            const startDow = service.getDayOfWeek(firstDateStr);
            const totalDays = service.getDaysInMonth(viewYear, viewMonth);

            daysGrid.innerHTML = '';
            for (let i = 0; i < startDow; i++) {
                const span = document.createElement('span');
                span.className = 'cal-day-empty';
                daysGrid.appendChild(span);
            }

            for (let day = 1; day <= totalDays; day++) {
                const dateStr = service.formatPlainDate({ year: viewYear, month: viewMonth, day });
                const isPast = dateStr < todayStr;
                const info = isPast ? { closed: true, availableCount: 0 } : service.getDaySlots(dateStr, { branchId });
                const selectable = !isPast && !info.closed && info.availableCount > 0;

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'cal-day-btn';
                if (dateStr === todayStr) btn.classList.add('is-today');
                if (dateStr === selectedDate) btn.classList.add('is-selected');
                btn.disabled = !selectable;
                btn.textContent = String(day);
                btn.setAttribute(
                    'aria-label',
                    `${service.formatHumanDateEs(dateStr)}${selectable ? `, ${info.availableCount} horarios disponibles` : ', cerrado'}`
                );

                if (selectable) {
                    btn.addEventListener('click', () => {
                        selectedDate = dateStr;
                        renderMonth();
                        renderSlots();
                    });
                }
                daysGrid.appendChild(btn);
            }
        };

        prevBtn?.addEventListener('click', () => {
            const prev = service.addMonthsToYearMonth(viewYear, viewMonth, -1);
            viewYear = prev.year;
            viewMonth = prev.month;
            renderMonth();
        });

        nextBtn?.addEventListener('click', () => {
            const next = service.addMonthsToYearMonth(viewYear, viewMonth, 1);
            viewYear = next.year;
            viewMonth = next.month;
            renderMonth();
        });

        return {
            refresh(newBranchId = null) {
                if (newBranchId !== null) branchId = newBranchId;
                const check = service.getDaySlots(selectedDate, { branchId });
                if (selectedDate < service.getTodayDateStr() || check.closed || check.availableCount === 0) {
                    selectedDate = service.findNextAvailableDate(service.getTodayDateStr(), 45, branchId);
                    const p = service.parsePlainDate(selectedDate);
                    viewYear = p.year;
                    viewMonth = p.month;
                }
                renderMonth();
                renderSlots();
            },
            getSelection() {
                return { date: selectedDate, time: selectedTime };
            }
        };
    };

    const bookingCalendar = createTestDriveCalendarController();

    document.getElementById('testdrive-booking-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const errEl = document.getElementById('bk-error-msg');
        const successBanner = document.getElementById('bk-success-banner');
        if (errEl) errEl.textContent = '';

        const { date, time } = bookingCalendar.getSelection();
        if (!date || !time) {
            if (errEl) errEl.textContent = 'Por favor elige una fecha y un horario disponible.';
            return;
        }

        const vehSelect = document.getElementById('bk-vehicle');
        const selectedOpt = vehSelect?.selectedOptions?.[0];
        const vehicleId = vehSelect?.value || '';
        const vehicleTitle = selectedOpt?.dataset?.title || 'Ver unidades disponibles en piso';
        const vehiclePrice = selectedOpt?.dataset?.price || '';

        const branches = config.contact?.branches || [];
        const branchId = document.getElementById('bk-branch')?.value || branches[0]?.id || '';
        const branchObj = branches.find((b) => b.id === branchId);

        try {
            const created = service.createAppointment({
                clientName: document.getElementById('bk-name')?.value || '',
                clientPhone: document.getElementById('bk-phone')?.value || '',
                vehicleId,
                vehicleTitle,
                vehiclePrice,
                appointmentType: document.getElementById('bk-type')?.value || 'Prueba de Manejo',
                branchId,
                branchName: branchObj?.shortName || branchObj?.name || '',
                date,
                time,
                notes: document.getElementById('bk-notes')?.value || '',
                source: 'web'
            });

            const waUrl = service.buildDealerBookingWhatsAppUrl(created, config);
            bookingCalendar.refresh(branchId);

            if (successBanner) {
                successBanner.hidden = false;
                setText(
                    'bk-success-text',
                    `${service.formatHumanDateEs(created.date, true)} a las ${service.formatTime12h(created.time)} · ${created.vehicleTitle}`
                );
                const waLink = document.getElementById('bk-success-wa-link');
                if (waLink) waLink.href = waUrl;
            }

            document.getElementById('bk-name').value = '';
            document.getElementById('bk-phone').value = '';
            document.getElementById('bk-notes').value = '';

            window.open(waUrl, '_blank', 'noopener,noreferrer');
        } catch (err) {
            if (errEl) errEl.textContent = err.message || 'No se pudo registrar la cita.';
            bookingCalendar.refresh(branchId);
        }
    });

    // ==========================================
    // UBICACIÓN Y CONMUTADOR DE SUCURSALES
    // ==========================================
    const getEffectiveBranches = (cfg) => {
        const list = cfg.contact?.branches || [];
        if (list.length > 0) return list;
        return [
            {
                id: 'principal',
                shortName: 'Sucursal Principal',
                name: cfg.info?.name || 'Piso de Ventas Principal',
                address: cfg.info?.address || '',
                phone: cfg.info?.phone || '',
                whatsapp: cfg.info?.whatsapp || '',
                hours: [cfg.info?.hours?.weekdays, cfg.info?.hours?.saturday].filter(Boolean).join(' · '),
                mapIframeSrc: cfg.contact?.mapIframeSrc || ''
            }
        ];
    };

    const renderLocationSection = () => {
        const branches = getEffectiveBranches(config);
        if (activeBranchIndex >= branches.length) activeBranchIndex = 0;
        const activeBranch = branches[activeBranchIndex];

        setText('loc-reference-text', config.info?.referenceLocation || config.info?.tagline || '');

        const tabsWrap = document.getElementById('location-branch-tabs');
        if (tabsWrap) {
            if (branches.length > 1) {
                tabsWrap.hidden = false;
                tabsWrap.innerHTML = '';
                branches.forEach((b, idx) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = `branch-tab-btn${idx === activeBranchIndex ? ' active' : ''}`;
                    btn.textContent = b.shortName || b.name;
                    btn.addEventListener('click', () => {
                        activeBranchIndex = idx;
                        renderLocationSection();
                    });
                    tabsWrap.appendChild(btn);
                });
            } else {
                tabsWrap.hidden = true;
                tabsWrap.innerHTML = '';
            }
        }

        setText('loc-branch-name', activeBranch.name || config.info?.name || 'Sucursal');
        setText('loc-branch-address', activeBranch.address || config.info?.address || '');
        setText(
            'loc-branch-hours',
            activeBranch.hours ||
                [config.info?.hours?.weekdays, config.info?.hours?.saturday, config.info?.hours?.sunday]
                    .filter(Boolean)
                    .join(' | ')
        );

        const phonesParts = [activeBranch.phone || config.info?.phone, config.info?.secondaryPhone].filter(Boolean);
        setText('loc-branch-phones', phonesParts.join(' / '));

        const mapsBtn = document.getElementById('loc-btn-maps');
        if (mapsBtn) {
            const q = encodeURIComponent(activeBranch.address || config.info?.address || config.info?.name || '');
            mapsBtn.href =
                activeBranch.mapsUrl ||
                config.info?.socials?.maps ||
                `https://www.google.com/maps/search/?api=1&query=${q}`;
        }

        const waBtn = document.getElementById('loc-btn-wa');
        if (waBtn) {
            const msg = `Hola ${config.info?.name || ''}, quiero visitar la sucursal ${activeBranch.shortName || activeBranch.name}. ¿Me comparten ubicación e informes?`;
            waBtn.href = service.buildWaUrl(activeBranch.whatsapp || config.info?.whatsapp, msg);
        }

        const iframe = document.getElementById('location-map-iframe');
        if (iframe) {
            const targetSrc = activeBranch.mapIframeSrc || config.contact?.mapIframeSrc || '';
            if (targetSrc && iframe.src !== targetSrc) {
                iframe.src = targetSrc;
            }
        }
    };

    // ==========================================
    // FULL PAGE RENDER
    // ==========================================
    const renderFullPage = () => {
        applyThemeVariables(config);

        const info = config.info || {};
        const dealerName = info.name || 'AutoGalería Seminuevos';
        document.title = `${dealerName} — ${info.tagline || 'Autos Seminuevos Certificados'}`;

        const baseWaUrl = service.buildWaUrl(
            info.whatsapp,
            info.whatsappMessage || `Hola ${dealerName}, solicito informes de su inventario.`
        );
        const mainTelHref = service.normalizeTelHref(info.phone);

        // Topbar
        setText('topbar-address', info.shortAddress || info.address || '');
        setText(
            'topbar-hours',
            [info.hours?.weekdays, info.hours?.saturday].filter(Boolean).join(' · ')
        );
        const topbarAff = document.getElementById('topbar-affiliation');
        const heroAff = document.getElementById('hero-affiliation');
        if (info.affiliationBadge) {
            if (topbarAff) {
                topbarAff.hidden = false;
                topbarAff.textContent = info.affiliationBadge;
            }
            if (heroAff) {
                heroAff.hidden = false;
                heroAff.textContent = info.affiliationBadge;
            }
        } else {
            if (topbarAff) topbarAff.hidden = true;
            if (heroAff) heroAff.hidden = true;
        }

        const topbarPhone = document.getElementById('topbar-phone');
        if (topbarPhone) topbarPhone.href = mainTelHref;
        setText('topbar-phone-text', info.phone || '');
        const topbarWa = document.getElementById('topbar-wa');
        if (topbarWa) topbarWa.href = baseWaUrl;

        // Logos flexibles (Navbar claro + Footer oscuro)
        const navLogo = document.getElementById('nav-logo');
        if (navLogo) navLogo.innerHTML = buildFlexibleLogoHTML(info, 'lightBg');
        const footerLogo = document.getElementById('footer-logo');
        if (footerLogo) footerLogo.innerHTML = buildFlexibleLogoHTML(info, 'darkBg');

        // Links de navegación
        const links = config.nav?.links || [];
        const desktopNav = document.getElementById('nav-links-desktop');
        const mobileNav = document.getElementById('mobile-nav-links');
        const footerNav = document.getElementById('footer-nav-links');

        if (desktopNav) {
            desktopNav.innerHTML = links
                .map((l) => `<a href="${escapeHTML(l.href)}">${escapeHTML(l.text)}</a>`)
                .join('');
        }
        if (mobileNav) {
            mobileNav.innerHTML = links
                .map((l) => `<a href="${escapeHTML(l.href)}">${escapeHTML(l.text)}</a>`)
                .join('');
            mobileNav.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMobileMenu));
        }
        if (footerNav) {
            footerNav.innerHTML = links
                .map((l) => `<li><a href="${escapeHTML(l.href)}">${escapeHTML(l.text)}</a></li>`)
                .join('');
        }

        const navCta = document.getElementById('nav-cta');
        if (navCta) {
            navCta.href = baseWaUrl;
            const span = navCta.querySelector('span');
            if (span) span.textContent = config.nav?.ctaText || 'Cotizar por WhatsApp';
        }
        const mobileWaCta = document.getElementById('mobile-wa-cta');
        if (mobileWaCta) mobileWaCta.href = baseWaUrl;
        const mobilePhoneCta = document.getElementById('mobile-phone-cta');
        if (mobilePhoneCta) {
            mobilePhoneCta.href = mainTelHref;
            mobilePhoneCta.textContent = `📞 Llamar: ${info.phone || ''}`;
        }

        // Hero
        const hero = config.hero || {};
        setText('hero-eyebrow', hero.eyebrow || 'SEMINUEVOS CERTIFICADOS');
        const heroTitle = document.getElementById('hero-title');
        if (heroTitle && hero.headline) {
            heroTitle.innerHTML = `${escapeHTML(hero.headline.part1 || '')} <span class="text-highlight">${escapeHTML(hero.headline.highlight || '')}</span> ${escapeHTML(hero.headline.part2 || '')}`;
        }
        setText('hero-description', hero.description || info.tagline || '');
        setText('hero-btn-primary-text', hero.primaryBtnText || 'Ver Inventario Disponible');
        setText('hero-btn-secondary-text', hero.secondaryBtnText || 'Agendar Prueba de Manejo');

        const highlightsEl = document.getElementById('hero-highlights');
        if (highlightsEl && Array.isArray(hero.highlights)) {
            highlightsEl.innerHTML = hero.highlights
                .map(
                    (h) =>
                        `<li><span class="material-symbols-outlined" aria-hidden="true">verified</span><span>${escapeHTML(h)}</span></li>`
                )
                .join('');
        }

        const statsGrid = document.getElementById('hero-stats-grid');
        if (statsGrid && Array.isArray(hero.stats)) {
            statsGrid.innerHTML = hero.stats
                .map(
                    (st) =>
                        `<div class="hero-stat-item"><strong>${escapeHTML(st.value)}</strong><span>${escapeHTML(st.label)}</span></div>`
                )
                .join('');
        }

        // Carrusel de fondo Hero
        const heroCarousel = document.getElementById('hero-bg-carousel');
        if (heroCarousel && Array.isArray(hero.carouselImages) && hero.carouselImages.length > 0) {
            heroCarousel.innerHTML = hero.carouselImages
                .map(
                    (src, idx) =>
                        `<img src="${escapeHTML(src)}" alt="" class="${idx === 0 ? 'active' : ''}" loading="${idx === 0 ? 'eager' : 'lazy'}">`
                )
                .join('');
            if (heroTimer) clearInterval(heroTimer);
            if (hero.carouselImages.length > 1) {
                let slideIdx = 0;
                heroTimer = setInterval(() => {
                    const imgs = heroCarousel.querySelectorAll('img');
                    if (imgs.length < 2) return;
                    imgs[slideIdx]?.classList.remove('active');
                    slideIdx = (slideIdx + 1) % imgs.length;
                    imgs[slideIdx]?.classList.add('active');
                }, 5500);
            }
        }

        const availableCount = (config.inventory || []).filter((v) => v.status !== 'sold').length;
        setText('hero-available-pill', `${availableCount} unidades disponibles`);

        // Marquee y marcas
        const marqueeTrack = document.getElementById('trust-marquee-track');
        if (marqueeTrack) {
            const items =
                Array.isArray(config.trustMarquee) && config.trustMarquee.length > 0
                    ? config.trustMarquee
                    : ['✦ Garantía Mecánica por Escrito', '✦ Revisión Legal REPUVE', '✦ Crédito Automotriz'];
            const block = items.map((t) => `<span class="marquee-item">${escapeHTML(t)}</span>`).join('');
            marqueeTrack.innerHTML = block + block;
        }

        const brandsRow = document.getElementById('brands-chips-row');
        if (brandsRow) {
            const derivedBrands =
                Array.isArray(config.brands) && config.brands.length > 0
                    ? config.brands
                    : [...new Set((config.inventory || []).map((v) => v.make).filter(Boolean))];
            brandsRow.innerHTML = '';
            derivedBrands.forEach((brand) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'brand-chip-btn';
                btn.dataset.brand = brand;
                btn.textContent = brand;
                btn.addEventListener('click', () => {
                    const already = filterState.search.trim().toLowerCase() === brand.toLowerCase();
                    filterState.search = already ? '' : brand;
                    renderCatalog();
                    document.getElementById('inventario')?.scrollIntoView({ behavior: 'smooth' });
                });
                brandsRow.appendChild(btn);
            });
        }

        // Catálogo + Pedido especial WA
        renderCatalog();
        const customOrderBtn = document.getElementById('btn-custom-order-wa');
        if (customOrderBtn) {
            customOrderBtn.href = service.buildWaUrl(
                info.whatsapp,
                `Hola ${dealerName}, busco una unidad o versión específica que no vi en su catálogo en línea. ¿Me apoyan a cotizarla?`
            );
        }

        // Simulador
        renderSimulator();

        // Pilares ("Por qué elegirnos")
        const pillarsGrid = document.getElementById('pillars-grid');
        if (pillarsGrid && Array.isArray(config.pillars)) {
            pillarsGrid.innerHTML = config.pillars
                .map(
                    (p) => `
                <article class="pillar-card">
                    <div class="pillar-icon">
                        <span class="material-symbols-outlined" aria-hidden="true">${escapeHTML(p.icon || 'verified')}</span>
                    </div>
                    <div>
                        <span class="pillar-sub">${escapeHTML(p.subtitle || '')}</span>
                        <h3>${escapeHTML(p.title)}</h3>
                    </div>
                    <p>${escapeHTML(p.desc)}</p>
                </article>
            `
                )
                .join('');
        }

        // Toma a cuenta
        const trade = config.tradeIn || {};
        setText('trade-eyebrow', trade.eyebrow || 'TOMA A CUENTA');
        setText('trade-title', trade.title || '¿Quieres Vender o Dar tu Auto a Cuenta?');
        setText('trade-desc', trade.description || '');
        const tradeSteps = document.getElementById('trade-steps');
        if (tradeSteps && Array.isArray(trade.steps)) {
            tradeSteps.innerHTML = trade.steps
                .map(
                    (st, i) => `
                <div class="trade-step-item">
                    <span class="trade-step-num">${i + 1}</span>
                    <div>
                        <h4>${escapeHTML(st.title)}</h4>
                        <p>${escapeHTML(st.desc)}</p>
                    </div>
                </div>
            `
                )
                .join('');
        }

        // Selectores de Reserva de Prueba de Manejo
        const bkVehicle = document.getElementById('bk-vehicle');
        if (bkVehicle) {
            bkVehicle.innerHTML = `<option value="" data-title="Ver varias unidades en sucursal" data-price="">Aún decidiendo / Ver varias unidades en piso</option>`;
            getFinanceableVehicles().forEach((v) => {
                const opt = document.createElement('option');
                opt.value = v.id;
                const title = `${v.make} ${v.model} ${v.year}`;
                const price = service.formatCurrencyMXN(v.price);
                opt.dataset.title = title;
                opt.dataset.price = price;
                opt.textContent = `${title} (${v.version || v.bodyType}) — ${price}`;
                bkVehicle.appendChild(opt);
            });
        }

        const effBranches = getEffectiveBranches(config);
        const bkBranchWrap = document.getElementById('bk-branch-wrap');
        const bkBranch = document.getElementById('bk-branch');
        if (bkBranch && bkBranchWrap) {
            bkBranch.innerHTML = '';
            effBranches.forEach((b) => {
                const opt = document.createElement('option');
                opt.value = b.id;
                opt.textContent = b.shortName || b.name;
                bkBranch.appendChild(opt);
            });
            bkBranchWrap.style.display = effBranches.length > 1 ? 'flex' : 'none';
            bkBranch.onchange = () => bookingCalendar.refresh(bkBranch.value);
        }
        bookingCalendar.refresh(bkBranch?.value || '');

        // Testimonios
        const reviewsGrid = document.getElementById('reviews-grid');
        if (reviewsGrid && Array.isArray(config.reviews)) {
            reviewsGrid.innerHTML = config.reviews
                .map(
                    (r) => `
                <article class="review-card">
                    <div>
                        <div class="review-stars" aria-label="${Number(r.rating) || 5} de 5 estrellas">${'★'.repeat(Math.min(5, Math.max(1, Number(r.rating) || 5)))}</div>
                        <p class="review-comment">“${escapeHTML(r.comment)}”</p>
                    </div>
                    <div class="review-author">
                        <strong>${escapeHTML(r.name)}</strong>
                        <span>${escapeHTML(r.vehicle || '')}</span>
                        <small>${escapeHTML(r.date || '')}</small>
                    </div>
                </article>
            `
                )
                .join('');
        }

        // Ubicación y Mapa
        renderLocationSection();

        // Footer y WhatsApp Flotante
        setText('footer-desc', config.footer?.description || info.tagline || '');
        setText('footer-hours-week', info.hours?.weekdays || '');
        setText('footer-hours-sat', info.hours?.saturday || '');
        setText('footer-hours-sun', info.hours?.sunday || '');
        setText('footer-phone', `📞 ${[info.phone, info.secondaryPhone].filter(Boolean).join(' / ')}`);
        setText('footer-email', info.email ? `✉️ ${info.email}` : '');
        setText('footer-address', `📍 ${info.address || ''}`);
        setText('footer-copyright', config.footer?.copyright || `© ${new Date().getFullYear()} ${dealerName}`);

        const footerSocials = document.getElementById('footer-socials');
        if (footerSocials) {
            const socials = info.socials || {};
            const pills = [
                socials.facebook && socials.facebook !== '#' ? ['Facebook', socials.facebook] : null,
                socials.instagram && socials.instagram !== '#' ? ['Instagram', socials.instagram] : null,
                socials.tiktok && socials.tiktok !== '#' ? ['TikTok', socials.tiktok] : null,
                ['WhatsApp', baseWaUrl]
            ].filter(Boolean);
            footerSocials.innerHTML = pills
                .map(
                    ([label, href]) =>
                        `<a href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer" class="social-pill">${escapeHTML(label)}</a>`
                )
                .join('');
        }

        const waFab = document.getElementById('whatsapp-fab');
        if (waFab) waFab.href = baseWaUrl;
    };

    // Sincronización en caliente con cambios hechos en /admin
    window.addEventListener('storage', (e) => {
        if (e.key === service.STORAGE_KEY) {
            config = service.getConfig();
            renderFullPage();
        } else if (e.key === service.APPOINTMENTS_STORAGE_KEY) {
            bookingCalendar.refresh();
        }
    });

    renderFullPage();
    checkInitialVehicleDeepLink();
});
