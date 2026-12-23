import { driver, type DriveStep } from "driver.js";

const TOUR_STORAGE_KEY = "testora.tourSeen";

export function hasSeenTour() {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(TOUR_STORAGE_KEY) === "1";
}

export function markTourSeen() {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOUR_STORAGE_KEY, "1");
}

const ALL_STEPS: DriveStep[] = [
  {
    element: '[data-tour="project-switcher"]',
    popover: {
      title: "Selector de proyecto",
      description:
        "Cambia rápidamente entre tus proyectos, crea uno nuevo o adminístralos desde aquí.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: '[data-tour="nav-cases"]',
    popover: {
      title: "Mis pruebas",
      description:
        "Aquí encuentras todos tus casos de prueba para editarlos, organizarlos y ejecutarlos.",
      side: "right",
      align: "start",
    },
  },
  {
    element: '[data-tour="nav-flows"]',
    popover: {
      title: "Flujos reutilizables",
      description:
        "Crea secuencias comunes (como iniciar sesión) y reutilízalas en distintas pruebas.",
      side: "right",
      align: "start",
    },
  },
  {
    element: '[data-tour="nav-jobs"]',
    popover: {
      title: "Historial de ejecuciones",
      description:
        "Sigue el progreso en vivo y consulta los resultados, capturas y detalles de cada ejecución.",
      side: "right",
      align: "start",
    },
  },
  {
    element: '[data-tour="nav-files"]',
    popover: {
      title: "Archivos adjuntos",
      description:
        "Sube documentos o imágenes para usarlos en los pasos de carga de tus pruebas.",
      side: "right",
      align: "start",
    },
  },
  {
    element: '[data-tour="nav-projects"]',
    popover: {
      title: "Proyectos y entornos",
      description:
        "Gestiona tus proyectos, sus URLs base y las credenciales de acceso para cada entorno.",
      side: "right",
      align: "start",
    },
  },
  {
    element: '[data-tour="nav-settings"]',
    popover: {
      title: "Configuración",
      description:
        "Ajusta reintentos, tiempos de espera y otras preferencias de ejecución.",
      side: "right",
      align: "end",
    },
  },
  {
    element: '[data-tour="tour-trigger"]',
    popover: {
      title: "Guía siempre disponible",
      description:
        "Puedes volver a abrir este recorrido en cualquier momento desde este botón.",
      side: "right",
      align: "end",
    },
  },
];

const CASES_STEPS: DriveStep[] = [
  {
    element: '[data-tour="cases-create"]',
    popover: {
      title: "Crear nueva prueba",
      description:
        "Pulsa aquí para grabar un recorrido paso a paso en el navegador y guardarlo como prueba.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: '[data-tour="cases-search"]',
    popover: {
      title: "Buscar y filtrar",
      description:
        "Encuentra pruebas por nombre o filtra según su último resultado en el entorno activo.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: '[data-tour="cases-runbar"]',
    popover: {
      title: "Barra de ejecución",
      description:
        "Configura el navegador, el entorno activo, si deseas ver la ventana al ejecutar y las opciones avanzadas.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="cases-selection"]',
    popover: {
      title: "Acciones en lote",
      description:
        "Selecciona varias pruebas para ejecutarlas juntas, reintentar solo las fallidas o eliminarlas.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="cases-row-actions"]',
    popover: {
      title: "Ejecutar y más opciones",
      description:
        "Ejecuta una prueba al instante o abre el menú para editarla, duplicarla, ver su historial o eliminarla.",
      side: "left",
      align: "center",
    },
  },
];

const RECORDING_STEPS: DriveStep[] = [
  {
    element: '[data-tour="rec-status"]',
    popover: {
      title: "Estado de la grabación",
      description:
        "Aquí ves el entorno, el navegador activo, cuántos pasos llevas capturados y el tiempo de la sesión.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="rec-controls"]',
    popover: {
      title: "Controles de sesión",
      description:
        "Puedes pausar y reanudar la grabación cuando quieras, o cancelarla si prefieres empezar de nuevo.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: '[data-tour="rec-hint"]',
    popover: {
      title: "Interactúa en el navegador",
      description:
        "Realiza el recorrido en la ventana que se abrió. Pulsa Comprobar allí para verificar un resultado en la página.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="rec-steps"]',
    popover: {
      title: "Pasos capturados en vivo",
      description:
        "Cada acción aparece aquí al instante. Si algún paso sobra o quedó repetido, puedes eliminarlo con el ícono de papelera.",
      side: "top",
      align: "start",
    },
  },
];

function runTour(
  allSteps: DriveStep[],
  options?: { markSeen?: boolean; dark?: boolean },
) {
  const markSeen = options?.markSeen ?? false;
  const dark = options?.dark ?? false;
  const steps = allSteps.filter((step) => {
    if (typeof step.element !== "string") return true;
    const el = document.querySelector<HTMLElement>(step.element);
    return !!el && el.offsetParent !== null;
  });

  if (!steps.length) return;

  const tour = driver({
    showProgress: true,
    allowClose: true,
    animate: true,
    overlayOpacity: dark ? 0.65 : 0.45,
    stagePadding: 6,
    stageRadius: 10,
    popoverClass: dark ? "testora-tour testora-tour-dark" : "testora-tour",
    progressText: "{{current}} de {{total}}",
    nextBtnText: "Siguiente",
    prevBtnText: "Anterior",
    doneBtnText: "Finalizar",
    steps,
    onDestroyed: () => {
      if (markSeen) markTourSeen();
    },
  });

  tour.drive();
}

export function startTour(options?: { markSeen?: boolean; dark?: boolean }) {
  runTour(ALL_STEPS, { markSeen: options?.markSeen ?? true, dark: options?.dark });
}

export function startCasesTour(options?: { dark?: boolean }) {
  runTour(CASES_STEPS, { markSeen: false, dark: options?.dark });
}

export function startRecordingTour(options?: { dark?: boolean }) {
  runTour(RECORDING_STEPS, { markSeen: false, dark: options?.dark });
}
