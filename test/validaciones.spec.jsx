import { obtenerError, obtenerSugerencia, MENSAJES, fechaLocalISO } from "../src/lib/validaciones.js";

describe("validaciones.js — reglas de formularios (JS puro)", () => {
  it("11. Campo obligatorio vacío devuelve el mensaje 'requerido'; opcional vacío es válido", () => {
    expect(obtenerError({ tipo: "nombre", required: true }, "  ", {})).toBe(MENSAJES.requerido);
    expect(obtenerError({ tipo: "nombre", required: false }, "", {})).toBe("");
  });

  it("12. Nombre exige nombre y apellido solo con letras", () => {
    const campo = { tipo: "nombre", required: true };
    expect(obtenerError(campo, "Ana Pérez", {})).toBe("");
    expect(obtenerError(campo, "Ana", {})).toBe(MENSAJES.nombre);
    expect(obtenerError(campo, "Ana 123", {})).toBe(MENSAJES.nombre);
    expect(obtenerError(campo, "Ana " + "x".repeat(70), {})).toBe(MENSAJES.nombreLargo);
  });

  it("13. Email y teléfono validan formato", () => {
    expect(obtenerError({ tipo: "email", required: true }, "a@b.cl", {})).toBe("");
    expect(obtenerError({ tipo: "email", required: true }, "a@b", {})).toBe(MENSAJES.email);
    expect(obtenerError({ tipo: "telefono", required: true }, "+56 9 1234 5678", {})).toBe("");
    expect(obtenerError({ tipo: "telefono", required: true }, "12345", {})).toBe(MENSAJES.telefono);
  });

  it("14. Contraseña pide 8+ caracteres con letras y números; confirmar debe coincidir", () => {
    const campo = { tipo: "password", required: true };
    expect(obtenerError(campo, "Clave1234", {})).toBe("");
    expect(obtenerError(campo, "abcdefgh", {})).toBe(MENSAJES.password);
    expect(obtenerError(campo, "a1", {})).toBe(MENSAJES.password);
    expect(obtenerError({ tipo: "confirmar", required: true }, "Clave1234", { clave: "Clave1234" })).toBe("");
    expect(obtenerError({ tipo: "confirmar", required: true }, "otra", { clave: "Clave1234" })).toBe(MENSAJES.confirmar);
  });

  it("15. Personas: entero entre 1 y 12; fecha: ni pasada ni a más de 2 años", () => {
    const personas = { tipo: "personas", required: true };
    expect(obtenerError(personas, "12", {})).toBe("");
    expect(obtenerError(personas, "13", {})).toBe(MENSAJES.personas);
    expect(obtenerError(personas, "2.5", {})).toBe(MENSAJES.personas);
    const hoy = new Date();
    const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
    const lejana = new Date(hoy.getFullYear() + 3, hoy.getMonth(), hoy.getDate());
    const fecha = { tipo: "fecha", required: true };
    expect(obtenerError(fecha, fechaLocalISO(hoy), {})).toBe("");
    expect(obtenerError(fecha, fechaLocalISO(ayer), {})).toBe(MENSAJES.fechaPasada);
    expect(obtenerError(fecha, fechaLocalISO(lejana), {})).toBe(MENSAJES.fechaLejana);
  });

  it("16. Checkbox 'acepto' obligatorio y sugerencia de dominio de correo mal escrito", () => {
    expect(obtenerError({ tipo: "acepto", required: true }, false, {})).toBe(MENSAJES.acepto);
    expect(obtenerError({ tipo: "acepto", required: true }, true, {})).toBe("");
    expect(obtenerSugerencia("email", "ana@gmial.com")).toBe("¿Quisiste decir ana@gmail.com?");
    expect(obtenerSugerencia("email", "ana@gmail.com")).toBe("");
    expect(obtenerSugerencia("nombre", "ana@gmial.com")).toBe("");
  });
});
