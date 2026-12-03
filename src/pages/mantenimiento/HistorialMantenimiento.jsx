import { useEffect, useState, useRef } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Typography,
  Box,
  CircularProgress,
  Alert,
  IconButton,
  Tooltip,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import { mantenimientoService } from "../../services/mantenimientoService.js";
import { ModalEditarMantenimiento } from "./ModalEditarMantenimiento.jsx";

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

const renderCriticidadTexto = (criticidad) => {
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

export const HistorialMantenimiento = ({
  tipo_equipo,
  equipo_id,
  onActualizacion,
  onOrdenesCargadas,
}) => {
  const [ordenes, setOrdenes] = useState([]);
  const [loading, setLoading] = useState(Boolean(tipo_equipo && equipo_id));
  const [error, setError] = useState(null);

  const [modalEditOpen, setModalEditOpen] = useState(false);
  const [ordenSeleccionada, setOrdenSeleccionada] = useState(null);
  const [recargar, setRecargar] = useState(false);

  const onOrdenesCargadasRef = useRef(onOrdenesCargadas);
  useEffect(() => {
    onOrdenesCargadasRef.current = onOrdenesCargadas;
  }, [onOrdenesCargadas]);

  useEffect(() => {
    if (!tipo_equipo || !equipo_id) return;

    let cancelado = false;

    const cargarHistorial = async () => {
      try {
        const res = await mantenimientoService.getHistorialMantenimiento(
          tipo_equipo,
          equipo_id,
        );
        const dataReal = res?.data ? res : res;

        let lista = [];
        if (dataReal && (dataReal.status === "ok" || Array.isArray(dataReal))) {
          lista = Array.isArray(dataReal) ? dataReal : dataReal.data || [];
        }

        if (!cancelado) {
          setOrdenes(lista);
          setError(null);
          if (onOrdenesCargadasRef.current) {
            onOrdenesCargadasRef.current(lista);
          }
        }
      } catch (err) {
        if (!cancelado) {
          if (err.response?.status === 404) {
            setOrdenes([]);
            setError(null);
            if (onOrdenesCargadasRef.current) {
              onOrdenesCargadasRef.current([]);
            }
          } else {
            setError("No se pudo conectar con el servidor de mantenimiento.");
          }
        }
      } finally {
        if (!cancelado) {
          setLoading(false);
        }
      }
    };

    cargarHistorial();

    return () => {
      cancelado = true;
    };
  }, [tipo_equipo, equipo_id, recargar]);

  const handleOpenEdit = (orden) => {
    setOrdenSeleccionada(orden);
    setModalEditOpen(true);
  };

  if (loading)
    return (
      <Box display="flex" justifyContent="center" my={4}>
        <CircularProgress />
      </Box>
    );
  if (error) return <Alert severity="error">{error}</Alert>;
  if (ordenes.length === 0)
    return (
      <Alert severity="info">
        No hay órdenes de trabajo registradas para este activo.
      </Alert>
    );

  return (
    <Box my={2}>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label="tabla de mantenimiento">
          <TableHead sx={{ backgroundColor: "#f5f5f5" }}>
            <TableRow>
              <TableCell sx={{ fontWeight: "bold" }}>ID OT</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>
                Tipo / Criticidad
              </TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Estado</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>Fechas</TableCell>
              <TableCell sx={{ fontWeight: "bold" }}>
                Diagnóstico y Resolución
              </TableCell>
              <TableCell sx={{ fontWeight: "bold", textAlign: "center" }}>
                Acción
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {ordenes.map((orden) => (
              <TableRow key={orden.id_orden} hover>
                <TableCell sx={{ fontWeight: 600 }}>
                  #{orden.id_orden}
                </TableCell>
                <TableCell>
                  <Box sx={{ display: "flex", gap: 0.8, alignItems: "center" }}>
                    <Typography variant="caption" fontWeight="bold">
                      {orden.tipo_mantenimiento}
                    </Typography>
                    {renderCriticidadTexto(orden.criticidad)}
                  </Box>
                </TableCell>
                <TableCell>{renderChipEstadoOrden(orden.estado)}</TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  <Typography variant="body2">
                    Prog:{" "}
                    {new Date(orden.fecha_programada).toLocaleDateString(
                      "es-VE",
                      { timeZone: "UTC" },
                    )}
                  </Typography>
                  {orden.fecha_ejecucion && (
                    <Typography
                      variant="caption"
                      display="block"
                      sx={{ color: "#2e7d32", fontWeight: 600 }}
                    >
                      Ejec:{" "}
                      {new Date(orden.fecha_ejecucion).toLocaleDateString(
                        "es-VE",
                        { timeZone: "UTC" },
                      )}
                    </Typography>
                  )}
                </TableCell>
                <TableCell
                  sx={{
                    maxWidth: 360,
                    whiteSpace: "normal",
                    wordBreak: "break-word",
                  }}
                >
                  <Typography variant="body2">
                    {orden.descripcion_falla || "Sin descripción registrada."}
                  </Typography>
                  {orden.trabajo_realizado && (
                    <Typography
                      variant="caption"
                      display="block"
                      sx={{
                        mt: 0.5,
                        pt: 0.5,
                        borderTop: "1px dashed #e0e0e0",
                        color: "text.secondary",
                      }}
                    >
                      <strong>Resolución:</strong> {orden.trabajo_realizado}
                    </Typography>
                  )}
                </TableCell>

                <TableCell align="center">
                  <Tooltip title="Actualizar estado / registrar cierre">
                    <IconButton
                      size="small"
                      color="primary"
                      onClick={() => handleOpenEdit(orden)}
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
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <ModalEditarMantenimiento
        key={ordenSeleccionada ? ordenSeleccionada.id_orden : "modal-vacio"}
        open={modalEditOpen}
        handleClose={() => setModalEditOpen(false)}
        orden={ordenSeleccionada}
        onSuccess={() => {
          setLoading(true);
          setRecargar((prev) => !prev);
          if (onActualizacion) onActualizacion();
        }}
      />
    </Box>
  );
};
