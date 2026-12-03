import { useState, useEffect, useRef } from "react";
import {
  Box,
  Typography,
  Paper,
  TextField,
  MenuItem,
  Button,
  ButtonGroup,
  CircularProgress,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Tooltip,
  Alert,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import VisibilityIcon from "@mui/icons-material/Visibility";
import EditIcon from "@mui/icons-material/Edit";
import RefreshIcon from "@mui/icons-material/Refresh";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";

import { HistorialHorometro } from "./HistorialHorometro";
import { HistorialMantenimiento } from "./HistorialMantenimiento";
import { ModalOrdenMantenimiento } from "./ModalOrdenMantenimiento";
import { ModalEditarMantenimiento } from "./ModalEditarMantenimiento";
import { ModalRegistrarHorometro } from "./ModalRegistrarHorometro";
import { equiposService } from "../../services/equiposService";
import { mantenimientoService } from "../../services/mantenimientoService";

const ETIQUETAS_TIPO_EQUIPO = {
  MOTOR: "Motor",
  BOMBA: "Bomba",
  GENERADOR: "Generador",
  VALVULA: "Válvula",
  CCM: "Tablero CCM",
};

const UMBRAL_HOROMETRO_DEFAULT = 250;

export const GestionMantenimiento = () => {
  // 📊 ESTADOS DEL TABLERO KPI, SEMÁFORO E HISTORIAL CERRADO
  const [kpis, setKpis] = useState({
    vencidas: 0,
    proximas: 0,
    en_plazo: 0,
    completadas_mes: 0,
    completadas_total: 0,
    canceladas: 0,
  });
  const [alertas, setAlertas] = useState([]);
  const [completadas, setCompletadas] = useState([]);
  const [canceladas, setCanceladas] = useState([]);
  const [cargandoResumen, setCargandoResumen] = useState(true);

  // 🎛️ ESTADOS DE FILTROS INTERACTIVOS
  const [filtroKpi, setFiltroKpi] = useState(null);
  const [filtroEstadoActivo, setFiltroEstadoActivo] = useState("TODAS");
  const [subFiltroCerradas, setSubFiltroCerradas] = useState("MES");

  // 💡 ESTADOS DE SELECTORES (Estación -> Tipo -> Equipo)
  const [listaEstaciones, setListaEstaciones] = useState([]);
  const [estacionId, setEstacionId] = useState("");
  const [cargandoEstaciones, setCargandoEstaciones] = useState(true);

  const [tipoEquipo, setTipoEquipo] = useState("");
  const [equipoId, setEquipoId] = useState("");
  const equipoPendienteRef = useRef(null);
  const [listaEquipos, setListaEquipos] = useState([]);
  const [cargandoLista, setCargandoLista] = useState(false);

  // 📋 ESTADOS DEL EXPEDIENTE TÉCNICO DEL ACTIVO SELECCIONADO
  const [busquedaActiva, setBusquedaActiva] = useState(null);
  const [recargaKey, setRecargaKey] = useState(0);
  const [tabValue, setTabValue] = useState(0);
  const [avisoHorometro, setAvisoHorometro] = useState(null);
  const [resumenHorometro, setResumenHorometro] = useState({
    totalHoras: 0,
    ultimaLectura: null,
    totalLecturas: 0,
    umbralPreventivo: UMBRAL_HOROMETRO_DEFAULT,
    horasParaProximo: UMBRAL_HOROMETRO_DEFAULT,
  });
  const [resumenOrdenesActivo, setResumenOrdenesActivo] = useState({
    total: 0,
    activas: 0,
    cerradas: 0,
  });

  // 🪟 MODALES
  const [modalOpen, setModalOpen] = useState(false);
  const [modalEditOpen, setModalEditOpen] = useState(false);
  const [modalHorometroOpen, setModalHorometroOpen] = useState(false);
  const [ordenEditando, setOrdenEditando] = useState(null);

  const seccionHistorialRef = useRef(null);

  const formatearDatos = (tipo, datosCrudos) => {
    switch (tipo) {
      case "MOTOR":
        return datosCrudos.map((item) => ({
          id: item.id_motor,
          label: `Motor ${item.marca_motor} - ${item.codigo_motor}`,
          raw: item,
        }));
      case "BOMBA":
        return datosCrudos.map((item) => ({
          id: item.id_bomba,
          label: `Bomba ${item.marca_bomba} - ${item.modelo_bomba}`,
          raw: item,
        }));
      case "VALVULA":
        return datosCrudos.map((item) => ({
          id: item.id_valvula,
          label: `Válvula ${item.marca_valvula} - ${item.modelo_valvula}`,
          raw: item,
        }));
      case "CCM":
        return datosCrudos.map((item) => ({
          id: item.id_ccm,
          label: `CCM Tablero #${item.id_ccm}`,
          raw: item,
        }));
      case "GENERADOR":
        return datosCrudos.map((item) => ({
          id: item.id_generador,
          label: `Generador ${item.potencia_principal}kW - ${item.fase} Fases`,
          raw: item,
        }));
      default:
        return [];
    }
  };

  // Extrae especificaciones técnicas legibles según el tipo de activo
  const obtenerEspecificacionesActivo = (tipo, raw) => {
    if (!raw) return [];
    const specs = [];
    if (tipo === "MOTOR") {
      if (raw.modelo_motor) specs.push(`Modelo: ${raw.modelo_motor}`);
      if (raw.tipo_motor) specs.push(`Tipo: ${raw.tipo_motor}`);
      if (raw.fase_motor) specs.push(`Fases: ${raw.fase_motor}`);
      if (raw.potencia_motor) specs.push(`Potencia: ${raw.potencia_motor}`);
      if (raw.rpm_motor) specs.push(`Vel: ${raw.rpm_motor} RPM`);
    } else if (tipo === "BOMBA") {
      if (raw.tipo_bomba) specs.push(`Tipo: ${raw.tipo_bomba}`);
      if (raw.q) specs.push(`Caudal (Q): ${raw.q}`);
      if (raw.num_etapa) specs.push(`Etapas: ${raw.num_etapa}`);
    } else if (tipo === "VALVULA") {
      if (raw.tipo_valvula) specs.push(`Tipo: ${raw.tipo_valvula}`);
      if (raw.pn) specs.push(`PN: ${raw.pn}`);
      if (raw.norma_brida) specs.push(`Brida: ${raw.norma_brida}`);
      if (raw.clase_valvula) specs.push(`Clase: ${raw.clase_valvula}`);
    } else if (tipo === "GENERADOR") {
      if (raw.marca_generador) specs.push(`Marca: ${raw.marca_generador}`);
      if (raw.modelo_generador) specs.push(`Modelo: ${raw.modelo_generador}`);
      if (raw.potencia_principal)
        specs.push(`Potencia: ${raw.potencia_principal} kW`);
      if (raw.fase) specs.push(`${raw.fase} Fases`);
    } else if (tipo === "CCM") {
      if (raw.nombre_ccm) specs.push(`Identificador: ${raw.nombre_ccm}`);
      if (raw.marca_ccm) specs.push(`Marca: ${raw.marca_ccm}`);
      if (raw.voltaje_ccm) specs.push(`Voltaje: ${raw.voltaje_ccm}`);
    }
    return specs;
  };

  // 📊 Recargar KPIs, Semáforo, Completadas y Canceladas (desde acciones o botón actualizar)
  const cargarResumenOperativo = async () => {
    setCargandoResumen(true);
    try {
      const res = await mantenimientoService.getResumenOperativo();
      if (res && res.status === "ok" && res.data) {
        setKpis({
          vencidas: res.data.kpis?.vencidas ?? 0,
          proximas: res.data.kpis?.proximas ?? 0,
          en_plazo: res.data.kpis?.en_plazo ?? 0,
          completadas_mes: res.data.kpis?.completadas_mes ?? 0,
          completadas_total: res.data.kpis?.completadas_total ?? 0,
          canceladas: res.data.kpis?.canceladas ?? 0,
        });
        setAlertas(res.data.alertas || []);
        setCompletadas(res.data.completadas || []);
        setCanceladas(res.data.canceladas || []);
      }
    } catch (error) {
      console.error("Error cargando resumen operativo:", error);
    } finally {
      setCargandoResumen(false);
    }
  };

  // EFECTO 1: Cargar Estaciones y Resumen Operativo al entrar a la vista
  useEffect(() => {
    let cancelado = false;

    const inicializarVista = async () => {
      try {
        const [resEstaciones, resResumen] = await Promise.all([
          equiposService.getEstaciones(),
          mantenimientoService.getResumenOperativo(),
        ]);

        if (!cancelado) {
          if (resEstaciones?.status === "ok" && resEstaciones.data) {
            setListaEstaciones(resEstaciones.data);
          }

          if (resResumen?.status === "ok" && resResumen.data) {
            setKpis({
              vencidas: resResumen.data.kpis?.vencidas ?? 0,
              proximas: resResumen.data.kpis?.proximas ?? 0,
              en_plazo: resResumen.data.kpis?.en_plazo ?? 0,
              completadas_mes: resResumen.data.kpis?.completadas_mes ?? 0,
              completadas_total: resResumen.data.kpis?.completadas_total ?? 0,
              canceladas: resResumen.data.kpis?.canceladas ?? 0,
            });
            setAlertas(resResumen.data.alertas || []);
            setCompletadas(resResumen.data.completadas || []);
            setCanceladas(resResumen.data.canceladas || []);
          }
        }
      } catch (error) {
        console.error("Error inicializando vista de mantenimiento:", error);
      } finally {
        if (!cancelado) {
          setCargandoEstaciones(false);
          setCargandoResumen(false);
        }
      }
    };

    inicializarVista();

    return () => {
      cancelado = true;
    };
  }, []);

  // EFECTO 2: Cargar equipos cuando cambia Estación o Tipo
  useEffect(() => {
    let cancelado = false;

    const cargarEquipos = async () => {
      if (!estacionId || !tipoEquipo) {
        setListaEquipos([]);
        return;
      }

      setCargandoLista(true);

      try {
        let res;
        if (tipoEquipo === "MOTOR")
          res = await equiposService.getMotoresPorEstacion(estacionId);
        else if (tipoEquipo === "BOMBA")
          res = await equiposService.getBombasPorEstacion(estacionId);
        else if (tipoEquipo === "VALVULA")
          res = await equiposService.getValvulasPorEstacion(estacionId);
        else if (tipoEquipo === "CCM")
          res = await equiposService.getCCMsPorEstacion(estacionId);
        else if (tipoEquipo === "GENERADOR")
          res = await equiposService.getGeneradoresPorEstacion(estacionId);

        if (!cancelado && res && res.status === "ok" && res.data) {
          const opcionesListas = formatearDatos(tipoEquipo, res.data);
          setListaEquipos(opcionesListas);

          if (equipoPendienteRef.current !== null) {
            setEquipoId(equipoPendienteRef.current);
            equipoPendienteRef.current = null;
          }
        }
      } catch (error) {
        console.error("Error cargando la lista de equipos:", error);
      } finally {
        if (!cancelado) {
          setCargandoLista(false);
        }
      }
    };

    cargarEquipos();

    return () => {
      cancelado = true;
    };
  }, [estacionId, tipoEquipo]);

  // EFECTO 3: Consultar acumulado de horómetro del activo cargado para la tarjeta resumen
  useEffect(() => {
    let cancelado = false;

    const cargarResumenHorometroActivo = async () => {
      if (!busquedaActiva?.tipo || !busquedaActiva?.id) {
        setResumenHorometro({
          totalHoras: 0,
          ultimaLectura: null,
          totalLecturas: 0,
          umbralPreventivo: UMBRAL_HOROMETRO_DEFAULT,
          horasParaProximo: UMBRAL_HOROMETRO_DEFAULT,
        });
        return;
      }

      try {
        const res = await mantenimientoService.getHistorialHorometro(
          busquedaActiva.tipo,
          busquedaActiva.id,
        );
        const lista = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
            ? res
            : [];

        const totalCalculado = Number(
          lista
            .reduce((acc, item) => acc + Number(item.horas_trabajadas || 0), 0)
            .toFixed(2),
        );
        const totalHoras = Number(
          res?.resumen?.total_horas_acumuladas ?? totalCalculado,
        );
        const umbral = Number(
          res?.resumen?.umbral_preventivo ?? UMBRAL_HOROMETRO_DEFAULT,
        );
        const faltan = Number(
          res?.resumen?.horas_para_proximo ??
            Number((umbral - (totalHoras % umbral)).toFixed(2)),
        );

        if (!cancelado) {
          setResumenHorometro({
            totalHoras,
            ultimaLectura: lista.length > 0 ? lista[0] : null,
            totalLecturas: lista.length,
            umbralPreventivo: umbral,
            horasParaProximo: faltan,
          });
        }
      } catch {
        if (!cancelado) {
          setResumenHorometro({
            totalHoras: 0,
            ultimaLectura: null,
            totalLecturas: 0,
            umbralPreventivo: UMBRAL_HOROMETRO_DEFAULT,
            horasParaProximo: UMBRAL_HOROMETRO_DEFAULT,
          });
        }
      }
    };

    cargarResumenHorometroActivo();

    return () => {
      cancelado = true;
    };
  }, [busquedaActiva, recargaKey]);

  // 🎛️ Activar / Desactivar filtro exclusivo de tarjeta KPI
  const handleToggleFiltroKpi = (clave) => {
    if (filtroKpi !== null && filtroKpi !== clave) return;

    if (filtroKpi === clave) {
      setFiltroKpi(null);
      setFiltroEstadoActivo("TODAS");
      setSubFiltroCerradas("MES");
    } else {
      setFiltroKpi(clave);
      setFiltroEstadoActivo("TODAS");
      setSubFiltroCerradas("MES");
    }
  };

  // ✏️ Abrir modal de edición rápida directamente desde el semáforo superior
  const handleOpenEditarDesdeSemaforo = (orden) => {
    setOrdenEditando(orden);
    setModalEditOpen(true);
  };

  // 👁️ Acción al hacer clic en "Ver" en la tabla superior
  const handleSeleccionarDesdeAlerta = (orden) => {
    if (orden.estacion_id) {
      if (
        estacionId === orden.estacion_id &&
        tipoEquipo === orden.tipo_equipo
      ) {
        equipoPendienteRef.current = null;
        setEquipoId(orden.equipo_id);
      } else {
        setEstacionId(orden.estacion_id);
        setTipoEquipo(orden.tipo_equipo);
        setEquipoId("");
        equipoPendienteRef.current = orden.equipo_id;
      }
    }
    setAvisoHorometro(null);
    setBusquedaActiva({
      tipo: orden.tipo_equipo,
      id: orden.equipo_id,
      nombreFallback: orden.nombre_equipo,
      estacionFallback: orden.nombre_estacion,
    });
    setRecargaKey((prev) => prev + 1);
    setTabValue(0);

    setTimeout(() => {
      seccionHistorialRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 150);
  };

  const recargarTodo = () => {
    setRecargaKey((prev) => prev + 1);
    cargarResumenOperativo();
  };

  const handleHorometroRegistrado = (res) => {
    if (res?.orden_automatica_generada) {
      setAvisoHorometro({
        severity: "warning",
        texto:
          res.description ||
          "Se alcanzó el umbral de horas y se generó una orden preventiva automática.",
      });
    } else if (res?.description) {
      setAvisoHorometro({
        severity: "success",
        texto: res.description,
      });
    }
    recargarTodo();
  };

  // Placeholder preparado para la futura generación de PDF de Hoja de Vida del equipo
  const handleGenerarHojaVidaPDF = () => {
    console.info("Generación de Hoja de Vida PDF pendiente por conectar:", {
      estacionId,
      busquedaActiva,
    });
  };

  // 🔍 Base de órdenes activas filtradas por la tarjeta KPI seleccionada
  const obtenerActivasPorKpi = () => {
    switch (filtroKpi) {
      case "VENCIDAS":
        return alertas.filter((a) => a.dias_restantes < 0);
      case "PROXIMAS":
        return alertas.filter(
          (a) => a.dias_restantes >= 0 && a.dias_restantes <= 7,
        );
      case "EN_PLAZO":
        return alertas.filter((a) => a.dias_restantes > 7);
      default:
        return alertas;
    }
  };

  const activasBase = obtenerActivasPorKpi();
  const conteoProgramadas = activasBase.filter(
    (a) => a.estado === "PROGRAMADO",
  ).length;
  const conteoEnProgreso = activasBase.filter(
    (a) => a.estado === "EN_PROGRESO",
  ).length;

  // 🔍 Filas finales a renderizar en la tabla superior
  const obtenerFilasTabla = () => {
    if (filtroKpi === "CERRADAS") {
      if (subFiltroCerradas === "MES") {
        return completadas.filter((c) => Number(c.es_mes_actual) === 1);
      }
      if (subFiltroCerradas === "CANCELADAS") {
        return canceladas;
      }
      return completadas;
    }

    if (filtroEstadoActivo === "PROGRAMADO") {
      return activasBase.filter((a) => a.estado === "PROGRAMADO");
    }
    if (filtroEstadoActivo === "EN_PROGRESO") {
      return activasBase.filter((a) => a.estado === "EN_PROGRESO");
    }
    return activasBase;
  };

  const obtenerEncabezadoTabla = () => {
    switch (filtroKpi) {
      case "VENCIDAS":
        return {
          titulo: "Filtro Activo: Órdenes Vencidas",
          subtitulo:
            "Mostrando únicamente órdenes cuya fecha programada ya pasó (vuelve a pulsar la tarjeta roja para ver todas)",
        };
      case "PROXIMAS":
        return {
          titulo: "Filtro Activo: Próximas a Vencer (≤ 7 días)",
          subtitulo:
            "Mostrando órdenes dentro de la ventana preventiva cercana (vuelve a pulsar la tarjeta naranja para ver todas)",
        };
      case "EN_PLAZO":
        return {
          titulo: "Filtro Activo: Órdenes en Plazo (> 7 días)",
          subtitulo:
            "Mostrando órdenes planificadas a futuro (vuelve a pulsar la tarjeta azul para ver todas)",
        };
      case "CERRADAS":
        if (subFiltroCerradas === "CANCELADAS") {
          return {
            titulo: "Historial de Órdenes Canceladas",
            subtitulo:
              "Mostrando órdenes de mantenimiento anuladas o canceladas",
          };
        }
        return {
          titulo: "Historial de Órdenes Completadas",
          subtitulo:
            subFiltroCerradas === "MES"
              ? "Mostrando trabajos ejecutados durante el mes actual"
              : "Mostrando todas las órdenes completadas históricamente",
        };
      default:
        return {
          titulo: "Semáforo de Atención Prioritaria",
          subtitulo:
            "Órdenes activas ordenadas desde las más urgentes hacia las próximas a vencer (pulsa cualquier tarjeta superior para filtrar)",
        };
    }
  };

  const filasMostradas = obtenerFilasTabla();
  const encabezadoTabla = obtenerEncabezadoTabla();

  // Datos resueltos del activo actualmente cargado en la sección inferior
  const equipoSeleccionadoObj = busquedaActiva
    ? listaEquipos.find((eq) => String(eq.id) === String(busquedaActiva.id)) ||
      null
    : null;
  const estacionSeleccionadaObj = listaEstaciones.find(
    (est) => String(est.id_est) === String(estacionId),
  );
  const nombreActivoMostrado =
    equipoSeleccionadoObj?.label ||
    busquedaActiva?.nombreFallback ||
    "Activo seleccionado";
  const nombreEstacionMostrada =
    estacionSeleccionadaObj?.nombre_est ||
    busquedaActiva?.estacionFallback ||
    "Estación de bombeo";
  const especificacionesActivo = busquedaActiva
    ? obtenerEspecificacionesActivo(
        busquedaActiva.tipo,
        equipoSeleccionadoObj?.raw,
      )
    : [];

  // 1. SEMÁFORO: Único bloque sólido de color en cada fila
  const renderChipSemaforo = (dias) => {
    if (dias < 0) {
      const atraso = Math.abs(dias);
      return (
        <Chip
          size="small"
          color="error"
          label={`Vencida (${atraso} ${atraso === 1 ? "día" : "días"})`}
          sx={{ fontWeight: "bold" }}
        />
      );
    }
    if (dias === 0) {
      return (
        <Chip
          size="small"
          color="warning"
          label="Vence hoy"
          sx={{ fontWeight: "bold" }}
        />
      );
    }
    if (dias <= 7) {
      return (
        <Chip
          size="small"
          color="warning"
          label={`En ${dias} ${dias === 1 ? "día" : "días"}`}
          sx={{ fontWeight: "bold" }}
        />
      );
    }
    return (
      <Chip
        size="small"
        color="info"
        label={`En ${dias} días`}
        sx={{ fontWeight: "bold" }}
      />
    );
  };

  // 2. ESTADO: Estilo ligero con punto de color
  const renderChipEstadoOrden = (estado) => {
    const estilos = {
      PROGRAMADO: {
        label: "Programado",
        color: "#0277bd",
        dot: "#0288d1",
        bg: "rgba(2, 136, 209, 0.08)",
        border: "rgba(2, 136, 209, 0.35)",
      },
      EN_PROGRESO: {
        label: "En Progreso",
        color: "#6a1b9a",
        dot: "#8e24aa",
        bg: "rgba(142, 36, 170, 0.08)",
        border: "rgba(142, 36, 170, 0.35)",
      },
      COMPLETADO: {
        label: "Completado",
        color: "#2e7d32",
        dot: "#2e7d32",
        bg: "rgba(46, 125, 50, 0.08)",
        border: "rgba(46, 125, 50, 0.35)",
      },
      CANCELADO: {
        label: "Cancelado",
        color: "#c62828",
        dot: "#d32f2f",
        bg: "rgba(211, 47, 47, 0.08)",
        border: "rgba(211, 47, 47, 0.35)",
      },
    };

    const actual = estilos[estado] || estilos.PROGRAMADO;

    return (
      <Box
        component="span"
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.8,
          px: 1.2,
          py: 0.35,
          borderRadius: "12px",
          fontSize: "0.75rem",
          fontWeight: 600,
          color: actual.color,
          backgroundColor: actual.bg,
          border: `1px solid ${actual.border}`,
          whiteSpace: "nowrap",
        }}
      >
        <Box
          component="span"
          sx={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            backgroundColor: actual.dot,
          }}
        />
        {actual.label}
      </Box>
    );
  };

  // 3. CRITICIDAD: Tipografía limpia sin recuadro extra
  const renderChipCriticidad = (criticidad) => {
    const coloresTexto = {
      CRITICA: "#c62828",
      ALTA: "#ef6c00",
      MEDIA: "#546e7a",
      BAJA: "#78909c",
    };
    return (
      <Typography
        component="span"
        variant="caption"
        sx={{
          fontWeight: 700,
          color: coloresTexto[criticidad] || "text.secondary",
          letterSpacing: "0.3px",
        }}
      >
        • {criticidad}
      </Typography>
    );
  };

  const obtenerEstiloTarjeta = (clave, colorBorde, fondoActivo) => {
    const estaActiva = filtroKpi === clave;
    const estaDeshabilitada = filtroKpi !== null && !estaActiva;

    return {
      flex: "1 1 210px",
      p: 2.5,
      borderLeft: `6px solid ${colorBorde}`,
      outline: estaActiva ? `2px solid ${colorBorde}` : "none",
      backgroundColor: estaActiva ? fondoActivo : "#ffffff",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      opacity: estaDeshabilitada ? 0.4 : 1,
      pointerEvents: estaDeshabilitada ? "none" : "auto",
      cursor: estaDeshabilitada ? "not-allowed" : "pointer",
      userSelect: "none",
      transition: "all 0.2s ease",
      "&:hover": !estaDeshabilitada
        ? {
            transform: "translateY(-2px)",
            boxShadow: 4,
          }
        : {},
    };
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 2,
        }}
      >
        <Typography variant="h4" fontWeight="bold" color="primary">
          Gestión de Mantenimiento
        </Typography>
        <Tooltip title="Actualizar indicadores y alertas">
          <IconButton
            color="primary"
            onClick={cargarResumenOperativo}
            disabled={cargandoResumen}
          >
            <RefreshIcon />
          </IconButton>
        </Tooltip>
      </Box>

      {/* ================================================================= */}
      {/* BLOQUE 1: TABLERO KPI GLOBAL (4 TARJETAS INTERACTIVAS)            */}
      {/* ================================================================= */}
      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 3 }}>
        {/* TARJETA 1: VENCIDAS */}
        <Paper
          elevation={filtroKpi === "VENCIDAS" ? 4 : 2}
          onClick={() => handleToggleFiltroKpi("VENCIDAS")}
          sx={obtenerEstiloTarjeta("VENCIDAS", "#d32f2f", "#fff5f5")}
        >
          <Box>
            <Typography
              variant="subtitle2"
              color="text.secondary"
              fontWeight="bold"
            >
              ÓRDENES VENCIDAS
            </Typography>
            <Typography variant="h4" fontWeight="bold" color="error.main">
              {kpis.vencidas}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {filtroKpi === "VENCIDAS"
                ? "Activo • Clic para volver"
                : "Requieren atención inmediata"}
            </Typography>
          </Box>
          <WarningAmberIcon
            sx={{ fontSize: 42, color: "#d32f2f", opacity: 0.85 }}
          />
        </Paper>

        {/* TARJETA 2: PRÓXIMAS <= 7 DÍAS */}
        <Paper
          elevation={filtroKpi === "PROXIMAS" ? 4 : 2}
          onClick={() => handleToggleFiltroKpi("PROXIMAS")}
          sx={obtenerEstiloTarjeta("PROXIMAS", "#ed6c02", "#fff8f1")}
        >
          <Box>
            <Typography
              variant="subtitle2"
              color="text.secondary"
              fontWeight="bold"
            >
              PRÓXIMAS (≤ 7 DÍAS)
            </Typography>
            <Typography variant="h4" fontWeight="bold" color="warning.main">
              {kpis.proximas}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {filtroKpi === "PROXIMAS"
                ? "Activo • Clic para volver"
                : "Ventana preventiva cercana"}
            </Typography>
          </Box>
          <WarningAmberIcon
            sx={{ fontSize: 42, color: "#ed6c02", opacity: 0.85 }}
          />
        </Paper>

        {/* TARJETA 3: EN PLAZO > 7 DÍAS */}
        <Paper
          elevation={filtroKpi === "EN_PLAZO" ? 4 : 2}
          onClick={() => handleToggleFiltroKpi("EN_PLAZO")}
          sx={obtenerEstiloTarjeta("EN_PLAZO", "#0288d1", "#f0f7ff")}
        >
          <Box>
            <Typography
              variant="subtitle2"
              color="text.secondary"
              fontWeight="bold"
            >
              EN PLAZO (&gt; 7 DÍAS)
            </Typography>
            <Typography variant="h4" fontWeight="bold" color="info.main">
              {kpis.en_plazo}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {filtroKpi === "EN_PLAZO"
                ? "Activo • Clic para volver"
                : "Planificadas a futuro"}
            </Typography>
          </Box>
          <EventAvailableIcon
            sx={{ fontSize: 42, color: "#0288d1", opacity: 0.85 }}
          />
        </Paper>

        {/* TARJETA 4: CERRADAS / HISTÓRICO (COMPLETADAS + CANCELADAS) */}
        <Paper
          elevation={filtroKpi === "CERRADAS" ? 4 : 2}
          onClick={() => handleToggleFiltroKpi("CERRADAS")}
          sx={obtenerEstiloTarjeta("CERRADAS", "#2e7d32", "#f1f8f1")}
        >
          <Box>
            <Typography
              variant="subtitle2"
              color="text.secondary"
              fontWeight="bold"
            >
              CERRADAS / HISTÓRICO
            </Typography>
            <Typography variant="h4" fontWeight="bold" color="success.main">
              {kpis.completadas_total}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {filtroKpi === "CERRADAS"
                ? "Activo • Clic para volver"
                : `${kpis.completadas_mes} este mes • ${kpis.canceladas} ${kpis.canceladas === 1 ? "cancelada" : "canceladas"}`}
            </Typography>
          </Box>
          <EventAvailableIcon
            sx={{ fontSize: 42, color: "#2e7d32", opacity: 0.85 }}
          />
        </Paper>
      </Box>

      {/* ================================================================= */}
      {/* BLOQUE 2: SEMÁFORO DE ALERTAS / VISTA DE CERRADAS                 */}
      {/* ================================================================= */}
      <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 2,
            mb: 2,
          }}
        >
          <Box>
            <Typography variant="h6" fontWeight="bold">
              {encabezadoTabla.titulo}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {encabezadoTabla.subtitulo}
            </Typography>
          </Box>

          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            {filtroKpi === "CERRADAS" ? (
              <ButtonGroup size="small" color="success">
                <Button
                  variant={
                    subFiltroCerradas === "MES" ? "contained" : "outlined"
                  }
                  onClick={() => setSubFiltroCerradas("MES")}
                >
                  Este mes ({kpis.completadas_mes})
                </Button>
                <Button
                  variant={
                    subFiltroCerradas === "TODAS" ? "contained" : "outlined"
                  }
                  onClick={() => setSubFiltroCerradas("TODAS")}
                >
                  Todas completadas ({completadas.length})
                </Button>
                <Button
                  color="error"
                  variant={
                    subFiltroCerradas === "CANCELADAS"
                      ? "contained"
                      : "outlined"
                  }
                  onClick={() => setSubFiltroCerradas("CANCELADAS")}
                >
                  Canceladas ({canceladas.length})
                </Button>
              </ButtonGroup>
            ) : (
              <ButtonGroup size="small" color="primary">
                <Button
                  variant={
                    filtroEstadoActivo === "TODAS" ? "contained" : "outlined"
                  }
                  onClick={() => setFiltroEstadoActivo("TODAS")}
                >
                  Todas ({activasBase.length})
                </Button>
                <Button
                  variant={
                    filtroEstadoActivo === "PROGRAMADO"
                      ? "contained"
                      : "outlined"
                  }
                  onClick={() => setFiltroEstadoActivo("PROGRAMADO")}
                >
                  Programadas ({conteoProgramadas})
                </Button>
                <Button
                  color="secondary"
                  variant={
                    filtroEstadoActivo === "EN_PROGRESO"
                      ? "contained"
                      : "outlined"
                  }
                  onClick={() => setFiltroEstadoActivo("EN_PROGRESO")}
                >
                  En Progreso ({conteoEnProgreso})
                </Button>
              </ButtonGroup>
            )}
            {cargandoResumen && <CircularProgress size={24} />}
          </Box>
        </Box>

        {filasMostradas.length === 0 && !cargandoResumen ? (
          <Box sx={{ py: 3, textAlign: "center", color: "text.secondary" }}>
            <Typography variant="body1">
              {filtroKpi === "CERRADAS"
                ? subFiltroCerradas === "MES"
                  ? "No hay órdenes completadas registradas durante el mes actual."
                  : subFiltroCerradas === "CANCELADAS"
                    ? "No hay órdenes de mantenimiento canceladas."
                    : "Aún no hay órdenes de mantenimiento completadas en el historial."
                : "No hay órdenes de mantenimiento que coincidan con este filtro."}
            </Typography>
          </Box>
        ) : (
          <TableContainer sx={{ maxHeight: 320 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  {filtroKpi !== "CERRADAS" && (
                    <TableCell sx={{ fontWeight: "bold" }}>Semáforo</TableCell>
                  )}
                  <TableCell sx={{ fontWeight: "bold" }}>Estado</TableCell>
                  <TableCell sx={{ fontWeight: "bold" }}>Estación</TableCell>
                  <TableCell sx={{ fontWeight: "bold" }}>Equipo</TableCell>
                  <TableCell sx={{ fontWeight: "bold" }}>
                    Tipo / Criticidad
                  </TableCell>
                  <TableCell sx={{ fontWeight: "bold" }}>
                    {filtroKpi === "CERRADAS"
                      ? subFiltroCerradas === "CANCELADAS"
                        ? "Fecha Prog."
                        : "Fecha Ejec."
                      : "Fecha Prog."}
                  </TableCell>
                  {filtroKpi === "CERRADAS" && (
                    <TableCell sx={{ fontWeight: "bold" }}>
                      {subFiltroCerradas === "CANCELADAS"
                        ? "Motivo / Observación"
                        : "Trabajo Realizado"}
                    </TableCell>
                  )}
                  <TableCell align="center" sx={{ fontWeight: "bold" }}>
                    Acción
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filasMostradas.map((orden) => (
                  <TableRow key={orden.id_orden} hover>
                    {filtroKpi !== "CERRADAS" && (
                      <TableCell>
                        {renderChipSemaforo(orden.dias_restantes)}
                      </TableCell>
                    )}
                    <TableCell>{renderChipEstadoOrden(orden.estado)}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {orden.nombre_estacion}
                    </TableCell>
                    <TableCell>{orden.nombre_equipo}</TableCell>
                    <TableCell>
                      <Box
                        sx={{ display: "flex", gap: 0.8, alignItems: "center" }}
                      >
                        <Typography variant="caption" fontWeight="bold">
                          {orden.tipo_mantenimiento}
                        </Typography>
                        {renderChipCriticidad(orden.criticidad)}
                      </Box>
                    </TableCell>
                    <TableCell>
                      {new Date(
                        filtroKpi === "CERRADAS" &&
                          subFiltroCerradas !== "CANCELADAS"
                          ? orden.fecha_ejecucion || orden.fecha_programada
                          : orden.fecha_programada,
                      ).toLocaleDateString("es-VE", {
                        timeZone: "UTC",
                      })}
                    </TableCell>
                    {filtroKpi === "CERRADAS" && (
                      <TableCell
                        sx={{
                          maxWidth: 230,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        <Tooltip
                          title={
                            orden.trabajo_realizado ||
                            orden.descripcion_falla ||
                            "Sin observaciones registradas."
                          }
                        >
                          <span>
                            {orden.trabajo_realizado ||
                              orden.descripcion_falla ||
                              "Sin observaciones registradas."}
                          </span>
                        </Tooltip>
                      </TableCell>
                    )}
                    <TableCell align="center">
                      <Box
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 0.8,
                        }}
                      >
                        {filtroKpi !== "CERRADAS" && (
                          <Tooltip title="Actualizar estado / cerrar orden">
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={() =>
                                handleOpenEditarDesdeSemaforo(orden)
                              }
                              sx={{
                                border: "1px solid",
                                borderColor: "primary.light",
                                borderRadius: 1,
                                p: "4px",
                              }}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<VisibilityIcon />}
                          onClick={() => handleSeleccionarDesdeAlerta(orden)}
                        >
                          Ver
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* ================================================================= */}
      {/* BLOQUE 3: BUSCADOR DE EXPEDIENTE TÉCNICO POR ESTACIÓN             */}
      {/* ================================================================= */}
      <Paper elevation={3} sx={{ p: 3, mb: 3, backgroundColor: "#f9fafb" }}>
        <Box sx={{ mb: 2 }}>
          <Typography variant="h6" fontWeight="bold">
            Consulta de Expediente Técnico por Activo
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Seleccione estación, tipo de máquina y equipo para cargar
            automáticamente su ficha e historial
          </Typography>
        </Box>

        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          <TextField
            select
            size="small"
            label="Estación de Bombeo"
            value={estacionId}
            onChange={(e) => {
              setEstacionId(e.target.value);
              setTipoEquipo("");
              setEquipoId("");
              equipoPendienteRef.current = null;
              setAvisoHorometro(null);
              setBusquedaActiva(null);
              setResumenOrdenesActivo({ total: 0, activas: 0, cerradas: 0 });
            }}
            variant="outlined"
            disabled={cargandoEstaciones}
            sx={{ flex: "1 1 240px", backgroundColor: "#ffffff" }}
          >
            {listaEstaciones.map((est) => (
              <MenuItem key={est.id_est} value={est.id_est}>
                {est.nombre_est}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            size="small"
            label="Tipo de Máquina"
            value={tipoEquipo}
            onChange={(e) => {
              setTipoEquipo(e.target.value);
              setEquipoId("");
              equipoPendienteRef.current = null;
              setAvisoHorometro(null);
              setBusquedaActiva(null);
              setResumenOrdenesActivo({ total: 0, activas: 0, cerradas: 0 });
            }}
            variant="outlined"
            disabled={!estacionId}
            sx={{ flex: "1 1 200px", backgroundColor: "#ffffff" }}
          >
            <MenuItem value="MOTOR">Motor</MenuItem>
            <MenuItem value="BOMBA">Bomba</MenuItem>
            <MenuItem value="GENERADOR">Generador</MenuItem>
            <MenuItem value="VALVULA">Válvula</MenuItem>
            <MenuItem value="CCM">Tablero CCM</MenuItem>
          </TextField>

          <TextField
            select
            size="small"
            label="Seleccione Equipo"
            value={equipoId}
            onChange={(e) => {
              const nuevoId = e.target.value;
              setEquipoId(nuevoId);
              equipoPendienteRef.current = null;
              setAvisoHorometro(null);
              if (nuevoId !== "") {
                setBusquedaActiva({ tipo: tipoEquipo, id: nuevoId });
                setRecargaKey((prev) => prev + 1);
                setTabValue(0);
              } else {
                setBusquedaActiva(null);
              }
            }}
            variant="outlined"
            disabled={!tipoEquipo || cargandoLista || listaEquipos.length === 0}
            sx={{ flex: "2 1 340px", backgroundColor: "#ffffff" }}
            InputProps={{
              startAdornment: cargandoLista ? (
                <CircularProgress size={18} sx={{ mr: 1 }} />
              ) : null,
            }}
          >
            {listaEquipos.length === 0 && !cargandoLista ? (
              <MenuItem disabled value="">
                No hay equipos registrados
              </MenuItem>
            ) : (
              listaEquipos.map((equipo) => (
                <MenuItem key={equipo.id} value={equipo.id}>
                  {equipo.label}
                </MenuItem>
              ))
            )}
          </TextField>
        </Box>
      </Paper>

      {/* ================================================================= */}
      {/* BLOQUE 4: EXPEDIENTE TÉCNICO DEL ACTIVO SELECCIONADO              */}
      {/* ================================================================= */}
      <Box ref={seccionHistorialRef}>
        {busquedaActiva ? (
          <Paper elevation={3} sx={{ p: 3 }}>
            {/* TARJETA RESUMEN DEL ACTIVO */}
            <Box
              sx={{
                p: 2.5,
                mb: 3,
                borderRadius: 2,
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderLeft: "6px solid #1976d2",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                flexWrap: "wrap",
                gap: 2,
              }}
            >
              {/* Columna izquierda: Identidad, ficha técnica y métricas del equipo */}
              <Box sx={{ flex: "1 1 420px" }}>
                <Typography
                  variant="overline"
                  sx={{
                    fontWeight: 700,
                    color: "primary.main",
                    letterSpacing: "0.8px",
                  }}
                >
                  {ETIQUETAS_TIPO_EQUIPO[busquedaActiva.tipo] ||
                    busquedaActiva.tipo}{" "}
                  • {nombreEstacionMostrada}
                </Typography>

                <Typography variant="h5" fontWeight="bold" sx={{ mb: 1 }}>
                  {nombreActivoMostrado}
                </Typography>

                {especificacionesActivo.length > 0 && (
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 1,
                      mb: 1.5,
                    }}
                  >
                    {especificacionesActivo.map((spec, idx) => (
                      <Chip
                        key={idx}
                        size="small"
                        variant="outlined"
                        label={spec}
                        sx={{ backgroundColor: "#ffffff", fontWeight: 500 }}
                      />
                    ))}
                  </Box>
                )}

                <Box
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 2.5,
                    alignItems: "center",
                    color: "text.secondary",
                    fontSize: "0.85rem",
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.6 }}>
                    <AccessTimeIcon fontSize="small" color="primary" />
                    <span>
                      <strong>Horómetro Acumulado:</strong>{" "}
                      {resumenHorometro.totalHoras.toFixed(2)} h
                      {resumenHorometro.ultimaLectura
                        ? ` (últ. ${new Date(
                            resumenHorometro.ultimaLectura.fecha_lectura,
                          ).toLocaleDateString("es-VE")})`
                        : ""}
                    </span>
                  </Box>

                  <span>
                    <strong>Próximo Preventivo:</strong> en{" "}
                    {resumenHorometro.horasParaProximo.toFixed(2)} h
                  </span>

                  <span>
                    <strong>Órdenes:</strong> {resumenOrdenesActivo.activas}{" "}
                    activas • {resumenOrdenesActivo.cerradas} cerradas
                  </span>
                </Box>
              </Box>

              {/* Columna derecha: Acciones rápidas del activo */}
              <Box
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 1.2,
                  alignItems: "center",
                }}
              >
                <Button
                  variant="contained"
                  color="primary"
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={() => setModalOpen(true)}
                >
                  Programar Orden
                </Button>

                <Button
                  variant="outlined"
                  color="primary"
                  size="small"
                  startIcon={<AccessTimeIcon />}
                  onClick={() => setModalHorometroOpen(true)}
                >
                  + Horómetro
                </Button>

                <Tooltip title="Generar Hoja de Vida PDF del equipo (Próximamente)">
                  <span>
                    <Button
                      variant="outlined"
                      color="error"
                      size="small"
                      startIcon={<PictureAsPdfIcon />}
                      onClick={handleGenerarHojaVidaPDF}
                    >
                      Hoja de Vida PDF
                    </Button>
                  </span>
                </Tooltip>
              </Box>
            </Box>

            {avisoHorometro && (
              <Alert
                severity={avisoHorometro.severity}
                onClose={() => setAvisoHorometro(null)}
                sx={{ mb: 2 }}
              >
                {avisoHorometro.texto}
              </Alert>
            )}

            {/* PESTAÑAS DEL EXPEDIENTE */}
            <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 2 }}>
              <Tabs
                value={tabValue}
                onChange={(e, newValue) => setTabValue(newValue)}
                textColor="primary"
                indicatorColor="primary"
              >
                <Tab
                  label={`Órdenes de Trabajo (${resumenOrdenesActivo.total})`}
                  sx={{ fontWeight: "bold", fontSize: "0.95rem" }}
                />
                <Tab
                  label={`Historial de Horómetro (${resumenHorometro.totalLecturas})`}
                  sx={{ fontWeight: "bold", fontSize: "0.95rem" }}
                />
              </Tabs>
            </Box>

            {tabValue === 0 && (
              <HistorialMantenimiento
                key={`mant-${busquedaActiva.tipo}-${busquedaActiva.id}-${recargaKey}`}
                tipo_equipo={busquedaActiva.tipo}
                equipo_id={busquedaActiva.id}
                onActualizacion={cargarResumenOperativo}
                onOrdenesCargadas={(lista) => {
                  const activas = lista.filter((o) =>
                    ["PROGRAMADO", "EN_PROGRESO"].includes(o.estado),
                  ).length;
                  setResumenOrdenesActivo({
                    total: lista.length,
                    activas,
                    cerradas: lista.length - activas,
                  });
                }}
              />
            )}

            {tabValue === 1 && (
              <HistorialHorometro
                key={`horo-${busquedaActiva.tipo}-${busquedaActiva.id}-${recargaKey}`}
                tipo_equipo={busquedaActiva.tipo}
                equipo_id={busquedaActiva.id}
                onRegistrosCargados={(lista, resumen) => {
                  setResumenHorometro({
                    totalHoras: resumen?.total_horas_acumuladas ?? 0,
                    ultimaLectura: lista.length > 0 ? lista[0] : null,
                    totalLecturas: lista.length,
                    umbralPreventivo:
                      resumen?.umbral_preventivo ?? UMBRAL_HOROMETRO_DEFAULT,
                    horasParaProximo:
                      resumen?.horas_para_proximo ?? UMBRAL_HOROMETRO_DEFAULT,
                  });
                }}
              />
            )}
          </Paper>
        ) : (
          <Paper
            variant="outlined"
            sx={{
              p: 4,
              textAlign: "center",
              color: "text.secondary",
              backgroundColor: "#fafafa",
            }}
          >
            <Typography variant="body1">
              Seleccione una estación, un tipo de máquina y un equipo arriba (o
              pulse <strong>Ver</strong> en el semáforo superior) para abrir su
              expediente técnico.
            </Typography>
          </Paper>
        )}
      </Box>

      {/* Modal para programar orden nueva */}
      {busquedaActiva && (
        <ModalOrdenMantenimiento
          open={modalOpen}
          handleClose={() => setModalOpen(false)}
          tipo_equipo={busquedaActiva.tipo}
          equipo_id={busquedaActiva.id}
          onSuccess={recargarTodo}
        />
      )}

      {/* Modal para registrar jornada de horómetro desde la tarjeta resumen */}
      {busquedaActiva && (
        <ModalRegistrarHorometro
          open={modalHorometroOpen}
          handleClose={() => setModalHorometroOpen(false)}
          tipo_equipo={busquedaActiva.tipo}
          equipo_id={busquedaActiva.id}
          totalHorasActuales={resumenHorometro.totalHoras}
          onSuccess={handleHorometroRegistrado}
        />
      )}

      {/* Modal para editar/cerrar orden directamente desde el semáforo */}
      <ModalEditarMantenimiento
        key={
          ordenEditando
            ? `edit-top-${ordenEditando.id_orden}`
            : "modal-editar-vacio"
        }
        open={modalEditOpen}
        handleClose={() => {
          setModalEditOpen(false);
          setOrdenEditando(null);
        }}
        orden={ordenEditando}
        onSuccess={recargarTodo}
      />
    </Box>
  );
};

export default GestionMantenimiento;
