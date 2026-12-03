import { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Alert,
  Box,
  Typography,
} from "@mui/material";
import { mantenimientoService } from "../../services/mantenimientoService.js";

export const ModalRegistrarHorometro = ({
  open,
  handleClose,
  tipo_equipo,
  equipo_id,
  totalHorasActuales = 0,
  onSuccess,
}) => {
  const [horas, setHoras] = useState("");
  const [observacion, setObservacion] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const acumuladoActual = Number(totalHorasActuales || 0);
  const horasIngresadas = parseFloat(horas);
  const nuevoAcumulado =
    !Number.isNaN(horasIngresadas) && horasIngresadas > 0
      ? Number((acumuladoActual + horasIngresadas).toFixed(2))
      : acumuladoActual;

  const cerrarModal = () => {
    if (loading) return;
    setHoras("");
    setObservacion("");
    setErrorMessage("");
    handleClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    if (!horas || Number.isNaN(horasIngresadas) || horasIngresadas <= 0) {
      setErrorMessage(
        "Ingrese una cantidad válida de horas trabajadas mayor a 0.",
      );
      return;
    }

    try {
      setLoading(true);

      const payload = {
        tipo_equipo,
        equipo_id,
        horas_trabajadas: horasIngresadas,
        observacion: observacion.trim() || null,
      };

      const res = await mantenimientoService.addLecturaHorometro(payload);

      if (res && res.status === "ok") {
        setHoras("");
        setObservacion("");
        onSuccess(res);
        handleClose();
      } else {
        setErrorMessage(
          res?.description || "Ocurrió un error al registrar las horas.",
        );
      }
    } catch (err) {
      console.error(err);
      setErrorMessage(
        err.response?.data?.description || "Error de conexión con el servidor.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={cerrarModal} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: "bold" }}>
        Registrar Horas Trabajadas
      </DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent dividers>
          {errorMessage && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorMessage}
            </Alert>
          )}

          <Box
            sx={{
              p: 1.5,
              mb: 2,
              borderRadius: 1.5,
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
              >
                Acumulado actual
              </Typography>
              <Typography variant="subtitle1" fontWeight="bold">
                {acumuladoActual.toFixed(2)} h
              </Typography>
            </Box>

            <Box sx={{ textAlign: "right" }}>
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
              >
                Nuevo acumulado
              </Typography>
              <Typography variant="subtitle1" fontWeight="bold" color="primary">
                {nuevoAcumulado.toFixed(2)} h
              </Typography>
            </Box>
          </Box>

          <TextField
            fullWidth
            label="Horas Trabajadas en la Jornada"
            type="number"
            inputProps={{ step: "0.01", min: "0.01" }}
            value={horas}
            onChange={(e) => setHoras(e.target.value)}
            placeholder="Ej: 8.50"
            sx={{ mb: 2 }}
            required
            autoFocus
          />

          <TextField
            fullWidth
            label="Observación (Opcional)"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Ej: Turno diurno de bombeo / Prueba de carga"
            inputProps={{ maxLength: 255 }}
            multiline
            rows={2}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={cerrarModal} color="inherit" disabled={loading}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={loading}
          >
            {loading ? "Guardando..." : "Guardar Registro"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};
