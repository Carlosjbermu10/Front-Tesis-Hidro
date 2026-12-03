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
} from "@mui/material";
import { mantenimientoService } from "../../services/mantenimientoService.js";

export const HistorialHorometro = ({
  tipo_equipo,
  equipo_id,
  onRegistrosCargados,
}) => {
  const [registros, setRegistros] = useState([]);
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
        const dataReal = res?.data ? res.data : res;
        const lista = Array.isArray(dataReal) ? dataReal : [];

        if (!cancelado) {
          setRegistros(lista);
          setError(null);
          if (onRegistrosCargadosRef.current) {
            onRegistrosCargadosRef.current(lista);
          }
        }
      } catch (err) {
        if (!cancelado) {
          if (err.response?.status === 404) {
            setRegistros([]);
            setError(null);
            if (onRegistrosCargadosRef.current) {
              onRegistrosCargadosRef.current([]);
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

  return (
    <Box my={2}>
      <Typography variant="subtitle1" sx={{ fontWeight: "bold", mb: 2 }}>
        Registro de Horas Operativas (Horómetro)
      </Typography>

      {registros.length === 0 ? (
        <Alert severity="info">
          No hay lecturas de horómetro registradas para este equipo.
        </Alert>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="tabla de horometros">
            <TableHead sx={{ backgroundColor: "#f5f5f5" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>ID Registro</TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>
                  Fecha y Hora de Lectura
                </TableCell>
                <TableCell sx={{ fontWeight: "bold" }}>
                  Horas Acumuladas
                </TableCell>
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
                    {row.horas_acumuladas} h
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
