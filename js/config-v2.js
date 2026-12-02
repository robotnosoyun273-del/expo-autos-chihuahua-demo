/**
 * Configuración Maestra Desacoplada — Expo Autos Chihuahua (Demo de prospección)
 * Datos reales: nombre, dirección, teléfono/WhatsApp y Facebook.
 * Datos representativos (reemplazar al cerrar): inventario, horarios, testimonios, logotipo y paleta.
 */
const dealerConfig = {
    // 1. TEMA E IDENTIDAD VISUAL (Inyectado por la agencia; no editable en /admin)
    theme: {
        colors: {
            primary: "#943E2F",        // Rojo óxido de la estructura del lote (foto Google Maps)
            primaryHover: "#733025",   // Rojo óxido oscuro
            accent: "#D97462",         // Rojo óxido claro para resaltar sobre negro
            dark: "#0B0B0B",           // Negro del fondo oficial
            darkElevated: "#1C1A18",   // Negro cálido elevado
            surface: "#FFFFFF",
            bg: "#F7F5F2",
            text: "#111111",
            textMuted: "#4B4A48",
            whatsapp: "#25D366"
        },
        fonts: {
            heading: "'Montserrat', sans-serif",
            body: "'Open Sans', sans-serif"
        }
    },

    // 2. INFORMACIÓN GENERAL, LOGOTIPO Y CONTACTO
    info: {
        name: "Expo Autos",
        legalName: "Expo Autos Chihuahua",
        tagline: "Venta de Autos Seminuevos · Financiamiento",
        slogan: "Tu Próxima Troca o Camioneta, Lista para Rodar en Chihuahua",
        affiliationBadge: "VENTA DE AUTOS SEMINUEVOS",
        logo: "images/logo-horizontal.png",
        logoWhite: "images/logo-horizontal-white.png",
        logoSvg: "",
        logoSvgLight: "",
        phone: "(614) 178-0055",
        secondaryPhone: "(614) 416-1603",
        whatsapp: "526141780055",
        whatsappMessage: "Hola Expo Autos, vi su catálogo en línea y me gustaría recibir informes sobre una unidad.",
        email: "expoautos1810@hotmail.com",
        address: "Blvd. Díaz Ordaz #102, esquina con Av. Juárez, Zona Centro, C.P. 31000, Chihuahua, Chih.",
        shortAddress: "Blvd. Díaz Ordaz #102 esq. Av. Juárez, Zona Centro",
        referenceLocation: "Esquina Blvd. Díaz Ordaz y Av. Juárez, Zona Centro de Chihuahua",
        city: "Chihuahua",
        hours: {
            weekdays: "Lunes a Viernes: 9:00 AM – 6:00 PM",
            saturday: "Sábados: 9:00 AM – 3:00 PM",
            sunday: "Domingos: Cerrado (Atención por WhatsApp)"
        },
        socials: {
            facebook: "https://www.facebook.com/p/Expoautos-Chihuahua-100067336793028/",
            instagram: "",
            tiktok: "",
            maps: "https://www.google.com/maps/place/Expo+Autos/@28.6337348,-106.081968,17z/data=!4m6!3m5!1s0x86ea5cf0b6ded065:0x347413a31301304!8m2!3d28.6337348!4d-106.081968"
        }
    },

    // 3. NAVEGACIÓN PRINCIPAL
    nav: {
        links: [
            { text: "Inventario", href: "#inventario" },
            { text: "Simulador", href: "#simulador" },
            { text: "Vender", href: "#vende-tu-auto" },
            { text: "Nosotros", href: "#por-que-elegirnos" },
            { text: "Citas", href: "#citas" },
            { text: "Ubicación", href: "#ubicacion" }
        ],
        ctaText: "Cotizar por WhatsApp"
    },

    // 4. HERO
    hero: {
        eyebrow: "LOTE FÍSICO EN CHIHUAHUA · ENTREGA INMEDIATA",
        headline: {
            part1: "Pickups y SUVs",
            highlight: "con Papeles en Regla",
            part2: "en el Centro de Chihuahua."
        },
        description: "Venta de autos seminuevos con financiamiento a partir de modelos 2014. Lobo, RAM, Cheyenne, Tacoma, SUVs familiares y sedanes con revisión mecánica, documentación verificada y opciones de financiamiento. Ven a verlas al lote o pide fotos y video por WhatsApp.",
        highlights: [
            "Documentación revisada: factura, REPUVE y tenencias",
            "Financiamiento con enganche desde el 25%",
            "Tomamos tu auto o troca a cuenta"
        ],
        primaryBtnText: "Ver Inventario Disponible",
        secondaryBtnText: "Agendar Prueba de Manejo",
        carouselImages: [
            "images/real/lote-expoautos.jpg",
            "images/autos/hero-1.jpg",
            "images/autos/hero-2.jpg",
            "images/autos/hero-3.jpg"
        ],
        stats: [
            { value: "14", label: "Unidades en Inventario" },
            { value: "4.5 ★", label: "Calificación en Google" },
            { value: "Desde 25%", label: "Enganche" },
            { value: "Desde 2014", label: "Modelos con Financiamiento" }
        ]
    },

    // 5. FRANJA ANIMADA DE CONFIANZA
    trustMarquee: [
        "✦ Factura y REPUVE verificados",
        "✦ Revisión mecánica antes de la venta",
        "✦ Financiamiento con enganche desde 25%",
        "✦ Tomamos tu auto a cuenta",
        "✦ Prueba de manejo sin compromiso",
        "✦ Fotos y video por WhatsApp"
    ],

    brands: [
        "Ford",
        "RAM",
        "Chevrolet",
        "Toyota",
        "Jeep",
        "Honda",
        "Volkswagen",
        "Nissan"
    ],

    // 6. SIMULADOR FINANCIERO (Editable en /admin)
    financing: {
        minDownPaymentPercent: 25,
        maxDownPaymentPercent: 70,
        defaultDownPaymentPercent: 35,
        annualInterestRate: 16.9,
        availableTerms: [12, 24, 36, 48],
        defaultTermMonths: 36,
        partnerBanks: "financieras y bancos aliados",
        legalDisclaimer: "Cálculo informativo con tasa anual referencial, sujeto a aprobación de crédito, perfil del solicitante y año-modelo de la unidad. No incluye seguro automotriz ni comisión por apertura.",
        requirements: [
            "Identificación oficial vigente (INE o Pasaporte)",
            "Comprobante de domicilio reciente (no mayor a 3 meses)",
            "Comprobantes de ingresos de los últimos 3 meses",
            "Solicitud de crédito firmada y consulta de Buró"
        ]
    },

    // 7. INVENTARIO (Unidades representativas para la demo — CRUD completo en /admin)
    inventory: [
        {
            id: "hb-kia-soul-2019",
            make: "Kia",
            model: "Soul",
            version: "EX 2.0L",
            year: 2019,
            price: 239000,
            mileage: 78000,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "Hatchback",
            traction: "FWD",
            engine: "2.0L 4 Cilindros 147 HP",
            colorExterior: "Blanco",
            colorInterior: "Tela Negra",
            badge: "Foto Real del Lote",
            featured: true,
            status: "available",
            image: "images/real/kia-soul-2019-1.jpg",
            gallery: [
                "images/real/kia-soul-2019-1.jpg",
                "images/real/kia-soul-2019-2.jpg",
                "images/real/kia-soul-2019-3.jpg",
                "images/real/kia-soul-2019-4.jpg",
                "images/real/kia-soul-2019-5.jpg"
            ],
            specs: {
                factura: "Consultar con asesor",
                duenos: "Consultar con asesor",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "147 HP",
                rines: "Aluminio 16 pulgadas"
            },
            features: [
                "Unidad física en el lote de Blvd. Díaz Ordaz",
                "Transmisión automática",
                "Volante multifunciones con controles de audio",
                "Aire acondicionado",
                "Amplio espacio interior y cajuela versátil",
                "Ideal para ciudad y bajo consumo"
            ]
        },
        {
            id: "pk-ford-lobo-lariat-2020",
            make: "Ford",
            model: "Lobo",
            version: "Lariat Doble Cabina 3.5L EcoBoost 4x4",
            year: 2020,
            price: 629000,
            mileage: 68400,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "Pickup",
            traction: "4x4",
            engine: "3.5L V6 EcoBoost Biturbo 375 HP",
            colorExterior: "Azul Marino Metálico",
            colorInterior: "Piel Negra",
            badge: "4x4 · Piel · EcoBoost",
            featured: true,
            status: "available",
            image: "images/autos/f150-lariat-2021.jpg",
            gallery: ["images/autos/f150-lariat-2021.jpg"],
            specs: {
                factura: "Original de agencia",
                duenos: "1 Dueño",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "375 HP / 470 lb-pie torque",
                rines: "Aluminio 20 pulgadas"
            },
            features: [
                "Tracción 4x4 electrónica con reductora",
                "Asientos de piel con calefacción y ajuste eléctrico",
                "Pantalla SYNC 3 con Apple CarPlay y Android Auto",
                "Cámara de reversa y sensores de estacionamiento",
                "Paquete de arrastre con control de frenos de remolque",
                "Estribos laterales y protector de batea"
            ]
        },
        {
            id: "pk-ram-1500-laramie-2020",
            make: "RAM",
            model: "1500",
            version: "Laramie Crew Cab 5.7L Hemi 4x4",
            year: 2020,
            price: 689000,
            mileage: 72500,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "Pickup",
            traction: "4x4",
            engine: "5.7L V8 HEMI 395 HP",
            colorExterior: "Gris Granito Metálico",
            colorInterior: "Piel Negra",
            badge: "V8 Hemi · Laramie",
            featured: true,
            status: "available",
            image: "images/autos/ram-1500-laramie-2020.jpg",
            gallery: ["images/autos/ram-1500-laramie-2020.jpg"],
            specs: {
                factura: "Original de agencia",
                duenos: "2 Dueños",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "395 HP / 410 lb-pie torque",
                rines: "Aluminio 20 pulgadas cromados"
            },
            features: [
                "Pantalla Uconnect de 8.4 pulgadas",
                "Asientos delanteros calefactables y ventilados",
                "Cabina Crew Cab con amplio espacio trasero",
                "RamBox de almacenamiento lateral",
                "Sensores de estacionamiento delanteros y traseros",
                "Arranque remoto desde la llave"
            ]
        },
        {
            id: "pk-chevrolet-cheyenne-lt-2019",
            make: "Chevrolet",
            model: "Cheyenne",
            version: "LT Doble Cabina 5.3L V8 4x4",
            year: 2019,
            price: 579000,
            mileage: 84300,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "Pickup",
            traction: "4x4",
            engine: "5.3L EcoTec3 V8 355 HP",
            colorExterior: "Negro",
            colorInterior: "Tela/Vinil Gris Oscuro",
            badge: "V8 · Lista para Trabajo",
            featured: true,
            status: "reserved",
            image: "images/autos/silverado-lt-2019.jpg",
            gallery: ["images/autos/silverado-lt-2019.jpg"],
            specs: {
                factura: "Original de agencia",
                duenos: "1 Dueño",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "355 HP / 383 lb-pie torque",
                rines: "Aluminio 18 pulgadas"
            },
            features: [
                "Tracción 4x4 con selector electrónico",
                "Pantalla de 8 pulgadas con Apple CarPlay",
                "Batea con recubrimiento y ganchos de sujeción",
                "Cámara de reversa de alta definición",
                "Control de descenso en pendientes",
                "OnStar con Wi-Fi 4G LTE"
            ]
        },
        {
            id: "pk-toyota-tacoma-trd-2021",
            make: "Toyota",
            model: "Tacoma",
            version: "TRD Off-Road Doble Cabina V6 4x4",
            year: 2021,
            price: 689000,
            mileage: 49800,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "Pickup",
            traction: "4x4",
            engine: "3.5L V6 278 HP",
            colorExterior: "Arena Quicksand",
            colorInterior: "Tela Negra TRD",
            badge: "TRD Off-Road · Equipada",
            featured: true,
            status: "available",
            image: "images/autos/tacoma-trd-2021.jpg",
            gallery: ["images/autos/tacoma-trd-2021.jpg"],
            specs: {
                factura: "Original de agencia Toyota",
                duenos: "1 Dueño",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "278 HP @ 6,000 RPM",
                rines: "Aluminio 17 pulgadas con llantas todo terreno"
            },
            features: [
                "Bloqueo de diferencial trasero y Crawl Control",
                "Suspensión TRD con amortiguadores Bilstein",
                "Toyota Safety Sense con control crucero adaptativo",
                "Placas protectoras inferiores",
                "Toma de corriente 120V en batea",
                "Cámara de reversa y pantalla táctil"
            ]
        },
        {
            id: "pk-ford-ranger-xlt-2020",
            make: "Ford",
            model: "Ranger",
            version: "XLT Doble Cabina 2.3L EcoBoost",
            year: 2020,
            price: 419000,
            mileage: 61200,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "Pickup",
            traction: "4x2",
            engine: "2.3L EcoBoost Turbo 270 HP",
            colorExterior: "Blanco Oxford",
            colorInterior: "Tela Gris",
            badge: "Rendidora · Turbo",
            featured: false,
            status: "available",
            image: "images/autos/ranger-xlt-2019.jpg",
            gallery: ["images/autos/ranger-xlt-2019.jpg"],
            specs: {
                factura: "Original de agencia",
                duenos: "1 Dueño",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "270 HP / 310 lb-pie torque",
                rines: "Aluminio 17 pulgadas"
            },
            features: [
                "Transmisión automática de 10 velocidades",
                "SYNC 3 con Apple CarPlay y Android Auto",
                "Asistente de frenado de emergencia",
                "Sensores de reversa",
                "Control crucero",
                "Faros de niebla"
            ]
        },
        {
            id: "suv-ford-expedition-2020",
            make: "Ford",
            model: "Expedition",
            version: "Limited 3.5L EcoBoost 4x4 · 8 Pasajeros",
            year: 2020,
            price: 799000,
            mileage: 71000,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "SUV",
            traction: "4x4",
            engine: "3.5L V6 EcoBoost Biturbo 375 HP",
            colorExterior: "Blanco Platino",
            colorInterior: "Piel Café",
            badge: "8 Pasajeros · 4x4",
            featured: true,
            status: "available",
            image: "images/autos/expedition-2020.jpg",
            gallery: ["images/autos/expedition-2020.jpg"],
            specs: {
                factura: "Original de agencia",
                duenos: "1 Dueño",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "375 HP / 470 lb-pie torque",
                rines: "Aluminio 20 pulgadas"
            },
            features: [
                "Tres filas de asientos para 8 pasajeros",
                "Quemacocos panorámico",
                "Tercera fila abatible eléctricamente",
                "Asientos de piel calefactables y ventilados",
                "Cámara 360° y asistente de estacionamiento",
                "Audio B&O Play"
            ]
        },
        {
            id: "suv-jeep-grand-cherokee-l-2022",
            make: "Jeep",
            model: "Grand Cherokee L",
            version: "Laredo 3.6L V6 4x4 · 3 Filas",
            year: 2022,
            price: 749000,
            mileage: 38600,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "SUV",
            traction: "4x4",
            engine: "3.6L Pentastar V6 293 HP",
            colorExterior: "Blanco Brillante",
            colorInterior: "Tela/Piel Negra",
            badge: "3 Filas · Bajo Km",
            featured: false,
            status: "available",
            image: "images/autos/grand-cherokee-2021.jpg",
            gallery: ["images/autos/grand-cherokee-2021.jpg"],
            specs: {
                factura: "Original de agencia",
                duenos: "1 Dueño",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "293 HP / 257 lb-pie torque",
                rines: "Aluminio 18 pulgadas negro"
            },
            features: [
                "Tres filas de asientos",
                "Pantalla Uconnect 5 de 10.1 pulgadas",
                "Sistema Quadra-Trac I 4x4",
                "Control crucero adaptativo",
                "Cajuela eléctrica",
                "Faros LED"
            ]
        },
        {
            id: "suv-toyota-rav4-2022",
            make: "Toyota",
            model: "RAV4",
            version: "XLE 2.5L AWD",
            year: 2022,
            price: 509000,
            mileage: 39500,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "SUV",
            traction: "AWD",
            engine: "2.5L Dynamic Force 203 HP",
            colorExterior: "Plata Metálico",
            colorInterior: "Tela Negra",
            badge: "AWD · Bajo Kilometraje",
            featured: false,
            status: "available",
            image: "images/autos/rav4-2022.jpg",
            gallery: ["images/autos/rav4-2022.jpg"],
            specs: {
                factura: "Original de agencia Toyota",
                duenos: "1 Dueño",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "203 HP",
                rines: "Aluminio 18 pulgadas"
            },
            features: [
                "Tracción integral AWD",
                "Toyota Safety Sense 2.0",
                "Pantalla táctil con Apple CarPlay y Android Auto",
                "Quemacocos eléctrico",
                "Cámara de reversa",
                "Control crucero adaptativo"
            ]
        },
        {
            id: "suv-honda-crv-2016",
            make: "Honda",
            model: "CR-V",
            version: "EXL 2.4L",
            year: 2016,
            price: 289000,
            mileage: 98000,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "SUV",
            traction: "FWD",
            engine: "2.4L i-VTEC 185 HP",
            colorExterior: "Blanco Perla",
            colorInterior: "Piel Gris",
            badge: "Familiar · Confiable",
            featured: false,
            status: "available",
            image: "images/autos/crv-2020.jpg",
            gallery: ["images/autos/crv-2020.jpg"],
            specs: {
                factura: "Original de agencia Honda",
                duenos: "2 Dueños",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "185 HP",
                rines: "Aluminio 17 pulgadas"
            },
            features: [
                "Asientos de piel",
                "Quemacocos eléctrico",
                "Cámara de reversa con Honda LaneWatch",
                "Clima automático de doble zona",
                "Bluetooth y entrada USB",
                "Bajo consumo de combustible"
            ]
        },
        {
            id: "sed-toyota-camry-xse-2021",
            make: "Toyota",
            model: "Camry",
            version: "XSE 2.5L",
            year: 2021,
            price: 449000,
            mileage: 52000,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "Sedán",
            traction: "FWD",
            engine: "2.5L Dynamic Force 206 HP",
            colorExterior: "Gris Celestial",
            colorInterior: "Piel Negra con Costuras Rojas",
            badge: "Deportivo XSE",
            featured: false,
            status: "available",
            image: "images/autos/camry-2021.jpg",
            gallery: ["images/autos/camry-2021.jpg"],
            specs: {
                factura: "Original de agencia Toyota",
                duenos: "1 Dueño",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "206 HP",
                rines: "Aluminio 19 pulgadas negro"
            },
            features: [
                "Asientos de piel con ajuste eléctrico",
                "Toyota Safety Sense 2.0",
                "Pantalla de 9 pulgadas con Apple CarPlay",
                "Cargador inalámbrico",
                "Escape deportivo de 4 salidas",
                "Techo panorámico"
            ]
        },
        {
            id: "dep-chevrolet-camaro-ss-2017",
            make: "Chevrolet",
            model: "Camaro",
            version: "SS 6.2L V8",
            year: 2017,
            price: 489000,
            mileage: 54000,
            transmission: "Automática",
            fuel: "Gasolina",
            bodyType: "Deportivo",
            traction: "RWD",
            engine: "6.2L V8 LT1 455 HP",
            colorExterior: "Azul Hyper",
            colorInterior: "Piel Negra",
            badge: "V8 455 HP",
            featured: true,
            status: "available",
            image: "images/autos/camaro-2019.jpg",
            gallery: ["images/autos/camaro-2019.jpg"],
            specs: {
                factura: "Original de agencia",
                duenos: "1 Dueño",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "455 HP / 455 lb-pie torque",
                rines: "Aluminio 20 pulgadas"
            },
            features: [
                "Frenos Brembo de alto desempeño",
                "Selector de modos de manejo",
                "Head-Up Display",
                "Audio Bose",
                "Asientos de piel calefactables",
                "Cámara de reversa"
            ]
        },
        {
            id: "dep-ford-mustang-gt-2017",
            make: "Ford",
            model: "Mustang",
            version: "GT 5.0L V8",
            year: 2017,
            price: 519000,
            mileage: 58000,
            transmission: "Manual",
            fuel: "Gasolina",
            bodyType: "Deportivo",
            traction: "RWD",
            engine: "5.0L V8 Coyote 435 HP",
            colorExterior: "Negro Sombra",
            colorInterior: "Piel Ébano",
            badge: "V8 Coyote · Manual",
            featured: false,
            status: "sold",
            image: "images/autos/mustang-gt-2019.jpg",
            gallery: ["images/autos/mustang-gt-2019.jpg"],
            specs: {
                factura: "Original de agencia",
                duenos: "1 Dueño",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "435 HP / 400 lb-pie torque",
                rines: "Aluminio 19 pulgadas"
            },
            features: [
                "Transmisión manual de 6 velocidades",
                "Line Lock y Launch Control",
                "Pantalla SYNC 3",
                "Asientos de piel climatizados",
                "Modos de manejo seleccionables",
                "Escape doble deportivo"
            ]
        },
        {
            id: "hb-vw-polo-2017",
            make: "Volkswagen",
            model: "Polo",
            version: "Comfortline 1.6L",
            year: 2017,
            price: 179000,
            mileage: 88000,
            transmission: "Manual",
            fuel: "Gasolina",
            bodyType: "Hatchback",
            traction: "FWD",
            engine: "1.6L 4 Cilindros 105 HP",
            colorExterior: "Azul Noche Metálico",
            colorInterior: "Tela Negra",
            badge: "Primer Auto · Económico",
            featured: false,
            status: "available",
            image: "images/autos/polo-2020.jpg",
            gallery: ["images/autos/polo-2020.jpg"],
            specs: {
                factura: "Original de agencia",
                duenos: "2 Dueños",
                garantia: "Revisión mecánica completa antes de entrega",
                potencia: "105 HP",
                rines: "Aluminio 15 pulgadas"
            },
            features: [
                "Bajo consumo de combustible",
                "Aire acondicionado",
                "Bluetooth y entrada USB",
                "Vidrios y espejos eléctricos",
                "Bolsas de aire frontales y laterales",
                "Mantenimiento económico"
            ]
        }
    ],

    // 8. PILARES DE CONFIANZA
    pillars: [
        {
            icon: "verified_user",
            title: "Papeles en Regla",
            subtitle: "Compra sin sorpresas",
            desc: "Revisamos factura, número de serie, REPUVE, tenencias y adeudos antes de poner cualquier unidad a la venta. Te mostramos el expediente completo."
        },
        {
            icon: "build_circle",
            title: "Revisión Mecánica",
            subtitle: "Unidades listas para rodar",
            desc: "Motor, transmisión, frenos, suspensión y 4x4 revisados antes de la entrega. Trae a tu mecánico de confianza cuando quieras."
        },
        {
            icon: "account_balance",
            title: "Financiamiento",
            subtitle: "Enganche desde el 25%",
            desc: "Te ayudamos a tramitar tu crédito con financieras aliadas, con plazos de 12 a 48 meses según tu perfil."
        },
        {
            icon: "sync_alt",
            title: "Tomamos tu Auto a Cuenta",
            subtitle: "Avalúo en el lote",
            desc: "Trae tu auto o troca actual y lo tomamos como parte del enganche, o te hacemos una oferta de compra."
        }
    ],

    // 9. TOMA A CUENTA / COMPRA DE AUTO
    tradeIn: {
        eyebrow: "AVALÚO SIN COSTO EN EL LOTE",
        title: "¿Quieres Vender tu Auto o Darlo a Cuenta?",
        description: "Mándanos los datos de tu unidad por WhatsApp y te damos una pre-oferta. Después la revisamos en el lote del Blvd. Díaz Ordaz y cerramos el trato con contrato y pago seguro.",
        steps: [
            { title: "Envía los datos básicos", desc: "Llena el formulario y recibe una pre-oferta por WhatsApp." },
            { title: "Revisión en el lote", desc: "Checamos estética, mecánica y papeles sin costo ni compromiso." },
            { title: "Pago o toma a cuenta", desc: "Firmamos contrato y recibes tu pago o lo abonamos al enganche." }
        ]
    },

    // 10. TESTIMONIOS (De ejemplo para la demo — reemplazar con reseñas reales de Google/Facebook)
    reviews: [
        {
            name: "Jesús R.",
            vehicle: "Compró RAM 1500 Laramie",
            rating: 5,
            date: "Testimonio de ejemplo",
            comment: "Me mandaron video de la troca por WhatsApp antes de ir. Llegué al lote, la revisé con mi mecánico y todo estaba como me dijeron. Trato directo y sin vueltas."
        },
        {
            name: "Claudia M.",
            vehicle: "Dejó su auto a cuenta por una RAV4",
            rating: 5,
            date: "Testimonio de ejemplo",
            comment: "Me tomaron mi carro como enganche a buen precio y en la misma semana salí con la camioneta. Me explicaron bien el financiamiento."
        },
        {
            name: "Omar G.",
            vehicle: "Compró Ford Lobo Lariat",
            rating: 5,
            date: "Testimonio de ejemplo",
            comment: "Buscaba una 4x4 para ir al rancho y aquí encontré varias opciones. Los papeles en orden y me la entregaron lista."
        }
    ],

    // 11. UBICACIÓN Y SUCURSALES (CRUD en /admin)
    contact: {
        mapIframeSrc: "https://maps.google.com/maps?q=28.6337348,-106.081968&z=17&hl=es&output=embed",
        branches: [
            {
                id: "sede-diaz-ordaz",
                shortName: "Lote Díaz Ordaz",
                name: "Expo Autos · Blvd. Gustavo Díaz Ordaz",
                address: "Blvd. Díaz Ordaz #102 esq. Av. Juárez, Zona Centro, 31000 Chihuahua, Chih.",
                phone: "(614) 178-0055",
                whatsapp: "526141780055",
                hours: "Lun–Vie 9:00–18:00 · Sáb 9:00–15:00",
                mapIframeSrc: "https://maps.google.com/maps?q=28.6337348,-106.081968&z=17&hl=es&output=embed"
            }
        ]
    },

    // 12. HORARIOS DEL CALENDARIO DE PRUEBAS DE MANEJO
    schedule: {
        slotDurationMinutes: 60,
        leadTimeMinutes: 30,
        days: {
            1: { enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
            2: { enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
            3: { enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
            4: { enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
            5: { enabled: true, start: "09:00", end: "18:00", breakStart: "", breakEnd: "" },
            6: { enabled: true, start: "09:00", end: "15:00", breakStart: "", breakEnd: "" },
            0: { enabled: false, start: "10:00", end: "14:00", breakStart: "", breakEnd: "" }
        },
        blockedDates: [],
        blockedSlots: {}
    },

    // 13. PIN DEL PANEL ADMIN (Desactivado para la demo)
    security: {
        pinEnabled: false,
        pin: "1234"
    },

    // 14. PIE DE PÁGINA
    footer: {
        description: "Lote de autos seminuevos en la Zona Centro de Chihuahua. Pickups, SUVs, sedanes y deportivos con papeles en regla, financiamiento y toma de auto a cuenta.",
        copyright: "© 2026 Expo Autos Chihuahua. Todos los derechos reservados."
    }
};

window.dealerConfig = dealerConfig;
