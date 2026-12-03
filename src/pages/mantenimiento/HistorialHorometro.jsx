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
  LinearProgress,
  Tooltip,
} from "@mui/material";
import { mantenimientoService } from "../../services/mantenimientoService.js";

const UMBRAL_DEFAULT = 250;

export const HistorialHorometro = ({
  tipo_equipo,
  equipo_id,
  onRegistrosCargados,
}) => {
  const [registros, setRegistros] = useState([]);
  const [resumen, setResumen] = useState({
    total_horas_acumuladas: 0,
    umbral_preventivo: UMBRAL_DEFAULT,
    horas_ciclo_actual: 0,
    horas_para_proximo: UMBRAL_DEFAULT,
  });
  const [loading, setLoading] = useState(Boolean(tipo_equipo && equipo_id));
  const [error, setError] = useState(null);

  const onRegistrosCargadosRef = useRef(onRegistrosCargados);
  useEffect(() => {
    onRegistrosCargadosRef.current = onRegistrosCargados;
  }, [onRegistrosCargados]);

  useEffect(() => {
    if (!tipo_equipo || !equipo_id) return;

    let cancelado = false;

    const cargarHistorial = async () => {
      try {
        const res = await mantenimientoService.getHistorialHorometro(
          tipo_equipo,
          equipo_id,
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

        const resumenFinal = res?.resumen
          ? {
              total_horas_acumuladas: Number(
                res.resumen.total_horas_acumuladas ?? totalCalculado,
              ),
              umbral_preventivo: Number(
                res.resumen.umbral_preventivo ?? UMBRAL_DEFAULT,
              ),
              horas_ciclo_actual: Number(
                res.resumen.horas_ciclo_actual ??
                  totalCalculado % UMBRAL_DEFAULT,
              ),
              horas_para_proximo: Number(
                res.resumen.horas_para_proximo ??
                  UMBRAL_DEFAULT - (totalCalculado % UMBRAL_DEFAULT),
              ),
            }
          : {
              total_horas_acumuladas: totalCalculado,
              umbral_preventivo: UMBRAL_DEFAULT,
              horas_ciclo_actual: Number(
                (totalCalculado % UMBRAL_DEFAULT).toFixed(2),
              ),
              horas_para_proximo: Number(
                (UMBRAL_DEFAULT - (totalCalculado % UMBRAL_DEFAULT)).toFixed(2),
              ),
            };

        if (!cancelado) {
          setRegistros(lista);
          setResumen(resumenFinal);
          setError(null);
          if (onRegistrosCargadosRef.current) {
            onRegistrosCargadosRef.current(lista, resumenFinal);
          }
        }
      } catch (err) {
        if (!cancelado) {
          if (err.response?.status === 404) {
            const resumenVacio = {
              total_horas_acumuladas: 0,
              umbral_preventivo: UMBRAL_DEFAULT,
              horas_ciclo_actual: 0,
              horas_para_proximo: UMBRAL_DEFAULT,
            };
            setRegistros([]);
            setResumen(resumenVacio);
            setError(null);
            if (onRegistrosCargadosRef.current) {
              onRegistrosCargadosRef.current([], resumenVacio);
            }
          } else {
            setError(
              "No se pudo conectar con el servidor para obtener los horómetros.",
            );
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
  }, [tipo_equipo, equipo_id]);

  if (loading)
    return (
      <Box display="flex" justifyContent="center" my={4}>
        <CircularProgress />
      </Box>
    );
  if (error) return <Alert severity="error">{error}</Alert>;

  const porcentajeCiclo = Math.min(
    100,
    Math.round(
      (resumen.horas_ciclo_actual / (resumen.umbral_preventivo || 1)) * 100,
    ),
  );
  const cercaDeMeta = resumen.horas_para_proximo <= 25;

  return (
    <Box my={2}>
      {/* BARRA RESUMEN DE HORAS ACUMULADAS Y META PREVENTIVA */}
      <Paper
        variant="outlined"
        sx={{
          p: 2,
          mb: 2.5,
          backgroundColor: "#f8fafc",
          borderColor: "#e2e8f0",
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 2,
            mb: 1.2,
          }}
        >
          <Box>
            <Typography
              variant="caption"
              color="text.secondary"
              fontWeight="bold"
            >
              HORÓMETRO TOTAL ACUMULADO
            </Typography>
            <Typography variant="h5" fontWeight="bold" color="primary.main">
              {resumen.total_horas_acumuladas.toFixed(2)} h
            </Typography>
          </Box>

          <Box sx={{ textAlign: { xs: "left", sm: "right" } }}>
            <Typography
              variant="caption"
              color="text.secondary"
              fontWeight="bold"
            >
              CICLO PREVENTIVO (CADA {resumen.umbral_preventivo} H)
            </Typography>
            <Typography
              variant="body2"
              fontWeight="bold"
              color={cercaDeMeta ? "warning.main" : "text.primary"}
            >
              {resumen.horas_ciclo_actual.toFixed(2)} /{" "}
              {resumen.umbral_preventivo} h • Faltan{" "}
              {resumen.horas_para_proximo.toFixed(2)} h
            </Typography>
          </Box>
        </Box>

        <LinearProgress
          variant="determinate"
          value={porcentajeCiclo}
          color={cercaDeMeta ? "warning" : "primary"}
          sx={{ height: 8, borderRadius: 4 }}
        />
      </Paper>

      <Typography variant="subtitle1" sx={{ fontWeight: "bold", mb: 1.5 }}>
        Bitácora de Jornadas Operativas
      </Typography>

      {registros.length === 0 ? (
        <Alert severity="info">
          No hay jornadas de horómetro registradas para este equipo.
        </Alert>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="tabla de horometros">
            <TableHead sx={{ backgroundColor: "#f5f5f5" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>ID</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>Fecha y Hora</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>
                  Horas Trabajadas
                </TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>
                  Registrado por
                </TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>Observación</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {registros.map((row) => (
                <TableRow key={row.id_registro} hover>
                  <TableCell sx={{ fontWeight: 600 }}>
                    #{row.id_registro}
                  </TableCell>
                  <TableCell>
                    {new Date(row.fecha_lectura).toLocaleString("es-VE")}
                  </TableCell>
                  <TableCell
                    sx={{
                      fontWeight: "bold",
                      color: "#1976d2",
                      fontSize: "0.95rem",
                    }}
                  >
                    +{Number(row.horas_trabajadas).toFixed(2)} h
                  </TableCell>
                  <TableCell>
                    {row.nombre_usuario ||
                      row.username_usuario ||
                      "No especificado"}
                  </TableCell>
                  <TableCell
                    sx={{
                      maxWidth: 260,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      color: row.observacion
                        ? "text.primary"
                        : "text.secondary",
                    }}
                  >
                    {row.observacion ? (
                      <Tooltip title={row.observacion}>
                        <span>{row.observacion}</span>
                      </Tooltip>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};

export default HistorialHorometro;
