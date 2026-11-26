"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { apiRequest, imagenUrl } from "@/lib/api";

const CATEGORIAS_FALLBACK = [
  { id: 0, nombre: "Todos", icono: "🥢" },
  { id: 1, nombre: "Makis & Rolls", icono: "🍱" },
  { id: 2, nombre: "Ceviches Nikkei", icono: "🐟" },
  { id: 3, nombre: "Tiraditos", icono: "🍋" },
  { id: 4, nombre: "Platos Calientes", icono: "🍲" },
  { id: 5, nombre: "Sashimi & Nigiri", icono: "🍣" },
  { id: 6, nombre: "Bebidas & Cocteles", icono: "🍹" },
  { id: 7, nombre: "Postres", icono: "🍨" },
];

const CLAVE_CARRITO_ID = "devoratottu-comanda-id";
const CLAVE_USUARIO = "devoratottu-usuario-sesion";

export default function Home() {
  // Estados de datos
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState(CATEGORIAS_FALLBACK);
  const [carrito, setCarrito] = useState([]);
  const [carritoId, setCarritoId] = useState("");
  const [cargandoProductos, setCargandoProductos] = useState(true);
  const [operacionEnCurso, setOperacionEnCurso] = useState(false);
  const [errorConexion, setErrorConexion] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState("Todos");

  // Vistas principales: 'carta' | 'reservas' | 'ubicacion' | 'kds'
  const [vistaActual, setVistaActual] = useState("carta");

  // Modales
  const [mostrarCarrito, setMostrarCarrito] = useState(false);
  const [mostrarModalPago, setMostrarModalPago] = useState(false);
  const [mostrarModalLogin, setMostrarModalLogin] = useState(false);
  const [platoDetalle, setPlatoDetalle] = useState(null);

  // Autenticación de usuario con ROLES: 'cliente' | 'chef' | 'mesero'
  const [usuario, setUsuario] = useState({
    id: 1,
    nombre: "Frank Piero (Cliente)",
    email: "cliente@devoratottu.pe",
    rol: "cliente",
  });
  const [formLogin, setFormLogin] = useState({ 
    email: "cliente@devoratottu.pe", 
    password: "123", 
    nombre: "Cliente Frecuente",
    rol: "cliente" 
  });
  const [modoRegistro, setModoRegistro] = useState(false);
  const [saldoUsuario, setSaldoUsuario] = useState(850.0);

  // Opciones de pedido
  const [tipoEntrega, setTipoEntrega] = useState("salon"); // 'salon' | 'delivery'
  const [mesaSeleccionada, setMesaSeleccionada] = useState("Mesa 04 (Salón Principal)");
  const [metodoPago, setMetodoPago] = useState("yape");
  const [comprobante, setComprobante] = useState("boleta");
  const [notificacion, setNotificacion] = useState("");
  const [compraRegistrada, setCompraRegistrada] = useState(null);

  // Personalización de ingredientes ("quitar si yo quiero")
  const [ingredientesSeleccionados, setIngredientesSeleccionados] = useState({});
  const [notaCocina, setNotaCocina] = useState("");
  const [cantidadDetalle, setCantidadDetalle] = useState(1);

  // Formulario de Reserva de Mesas
  const [reservaForm, setReservaForm] = useState({
    nombre_cliente: "Frank Piero Ccanto",
    telefono: "987654321",
    email: "fpiero@devoratottu.pe",
    fecha_reserva: "2026-11-20",
    hora_reserva: "19:30",
    num_personas: 4,
    mesa_numero: 5,
    notas: "Celebración especial, mesa cerca a la barra sushi por favor.",
  });
  const [reservaConfirmada, setReservaConfirmada] = useState(null);

  // Monitor KDS de Cocina en Tiempo Real (conectado a BD db_devora)
  const [comandasKDS, setComandasKDS] = useState([]);

  const dinero = (valor) =>
    new Intl.NumberFormat("es-PE", {
      style: "currency",
      currency: "PEN",
    }).format(valor || 0);

  // Verifica si el usuario actual tiene permisos de personal operativo
  const tienePermisoCocina = useMemo(() => {
    return usuario && (usuario.rol === "chef" || usuario.rol === "mesero");
  }, [usuario]);

  function normalizarCarrito(datos, catalogo) {
    return (datos.productos || []).map((linea) => {
      const producto = catalogo.find(
        (item) => item.id === Number(linea.producto_id)
      );

      return {
        ...producto,
        id: Number(linea.producto_id),
        detalleId: Number(linea.detalle_id),
        nombre: linea.nombre,
        imagen: linea.imagen_url || linea.imagen,
        precio: Number(linea.precio_unitario),
        cantidad: Number(linea.cantidad),
        personalizacion: linea.personalizacion || "",
      };
    });
  }

  // Cargar comandas activas desde la base de datos para KDS
  const sincronizarKDS = async () => {
    try {
      const datos = await apiRequest("/api/compras");
      if (Array.isArray(datos)) {
        setComandasKDS(datos);
      }
    } catch {}
  };

  useEffect(() => {
    let cancelar = false;

    try {
      const hoy = new Date().toISOString().split("T")[0];
      setReservaForm((prev) => ({ ...prev, fecha_reserva: hoy }));
    } catch {}

    try {
      const sesion = window.localStorage.getItem(CLAVE_USUARIO);
      if (sesion) {
        setUsuario(JSON.parse(sesion));
      }
    } catch {}

    const cargarDatos = async () => {
      try {
        const [catalogo, cats] = await Promise.all([
          apiRequest("/api/productos"),
          apiRequest("/api/productos/categorias").catch(() => []),
        ]);

        if (!Array.isArray(catalogo)) {
          throw new TypeError("El catálogo recibido no es válido.");
        }

        const productosNormalizados = catalogo.map((prod) => ({
          ...prod,
          id: Number(prod.id),
          precio: Number(prod.precio),
          descripcion: prod.descripcion || "Plato tradicional de autor con ingredientes frescos del mar peruano y técnica japonesa.",
          ingredientes: prod.ingredientes || "Pescado fresco, Arroz de sushi, Alga nori, Salsa de ají amarillo, Palta, Limón",
        }));

        if (cancelar) return;
        setProductos(productosNormalizados);

        if (Array.isArray(cats) && cats.length > 0) {
          setCategorias([
            { id: 0, nombre: "Todos", icono: "🥢" },
            ...cats.map((c) => ({
              id: c.id,
              nombre: c.nombre,
              icono:
                c.nombre.includes("Makis") ? "🍱" :
                c.nombre.includes("Ceviche") ? "🐟" :
                c.nombre.includes("Tiradito") ? "🍋" :
                c.nombre.includes("Caliente") ? "🍲" :
                c.nombre.includes("Sashimi") ? "🍣" :
                c.nombre.includes("Bebida") ? "🍹" : "🍨",
            })),
          ]);
        }

        let id = window.localStorage.getItem(CLAVE_CARRITO_ID);
        if (!id || !/^\d+$/.test(id) || Number(id) <= 0) {
          const nuevoCarrito = await apiRequest("/api/carritos", {
            method: "POST",
          });
          id = String(nuevoCarrito.carrito_id);
          window.localStorage.setItem(CLAVE_CARRITO_ID, id);
        }

        const datosCarrito = await apiRequest(`/api/carritos/${id}`);
        if (!cancelar) {
          setCarritoId(id);
          setCarrito(normalizarCarrito(datosCarrito, productosNormalizados));
          setErrorConexion("");
        }

        sincronizarKDS();
      } catch (error) {
        console.error("Error al cargar datos:", error);
        if (!cancelar) {
          setErrorConexion("Conectando con base de datos db_devora en Railway...");
        }
      } finally {
        if (!cancelar) setCargandoProductos(false);
      }
    };

    cargarDatos();

    const intervaloKDS = setInterval(() => {
      sincronizarKDS();
    }, 4000);

    return () => {
      cancelar = true;
      clearInterval(intervaloKDS);
    };
  }, []);

  const totalComanda = useMemo(() => {
    return carrito.reduce((acc, item) => acc + item.precio * item.cantidad, 0);
  }, [carrito]);

  const cantidadTotalPlatos = useMemo(() => {
    return carrito.reduce((acc, item) => acc + item.cantidad, 0);
  }, [carrito]);

  const platosFiltrados = useMemo(() => {
    return productos.filter((plato) => {
      const coincideCat =
        categoriaSeleccionada === "Todos" || plato.categoria === categoriaSeleccionada;
      const coincideBusqueda =
        plato.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        (plato.categoria &&
          plato.categoria.toLowerCase().includes(busqueda.toLowerCase())) ||
        (plato.descripcion &&
          plato.descripcion.toLowerCase().includes(busqueda.toLowerCase())) ||
        (plato.ingredientes &&
          plato.ingredientes.toLowerCase().includes(busqueda.toLowerCase()));
      return coincideCat && coincideBusqueda;
    });
  }, [productos, categoriaSeleccionada, busqueda]);

  const abrirDetallePlato = (plato) => {
    setPlatoDetalle(plato);
    setCantidadDetalle(1);
    setNotaCocina("");

    const lista = (plato.ingredientes || "")
      .split(",")
      .map((i) => i.trim())
      .filter(Boolean);

    const mapa = {};
    lista.forEach((ing) => {
      mapa[ing] = true;
    });
    setIngredientesSeleccionados(mapa);
  };

  const toggleIngrediente = (ing) => {
    setIngredientesSeleccionados((prev) => ({
      ...prev,
      [ing]: !prev[ing],
    }));
  };

  const agregarDesdeDetalle = async () => {
    if (!platoDetalle || !carritoId || operacionEnCurso) return;
    setOperacionEnCurso(true);

    const quitados = Object.entries(ingredientesSeleccionados)
      .filter(([_, activo]) => !activo)
      .map(([ing]) => `Sin ${ing}`);

    const notasFinales = [...quitados, notaCocina.trim()].filter(Boolean).join(" • ");

    try {
      await apiRequest(`/api/carritos/${carritoId}/productos`, {
        method: "POST",
        body: JSON.stringify({
          producto_id: platoDetalle.id,
          cantidad: cantidadDetalle,
          personalizacion: notasFinales,
        }),
      });
      const datosActualizados = await apiRequest(`/api/carritos/${carritoId}`);
      setCarrito(normalizarCarrito(datosActualizados, productos));
      setNotificacion(`✓ ${platoDetalle.nombre} agregado al pedido`);
      setTimeout(() => setNotificacion(""), 2500);
      setPlatoDetalle(null);
    } catch (err) {
      alert("Error al agregar plato: " + err.message);
    } finally {
      setOperacionEnCurso(false);
    }
  };

  const agregarRapido = async (e, plato) => {
    e.stopPropagation();
    if (!carritoId || operacionEnCurso) return;
    setOperacionEnCurso(true);
    try {
      await apiRequest(`/api/carritos/${carritoId}/productos`, {
        method: "POST",
        body: JSON.stringify({ producto_id: plato.id, cantidad: 1 }),
      });
      const datosActualizados = await apiRequest(`/api/carritos/${carritoId}`);
      setCarrito(normalizarCarrito(datosActualizados, productos));
      setNotificacion(`✓ ${plato.nombre} agregado`);
      setTimeout(() => setNotificacion(""), 2500);
    } catch (err) {
      console.error(err);
    } finally {
      setOperacionEnCurso(false);
    }
  };

  const modificarCantidad = async (e, platoId, delta) => {
    if (e) e.stopPropagation();
    if (!carritoId || operacionEnCurso) return;
    const item = carrito.find((i) => i.id === platoId);
    if (!item) return;

    setOperacionEnCurso(true);
    try {
      const nuevaCantidad = item.cantidad + delta;
      if (nuevaCantidad <= 0) {
        await apiRequest(`/api/carritos/${carritoId}/productos/${item.detalleId}`, {
          method: "DELETE",
        });
      } else {
        await apiRequest(`/api/carritos/${carritoId}/productos/${item.detalleId}`, {
          method: "PUT",
          body: JSON.stringify({ cantidad: nuevaCantidad }),
        });
      }
      const datosActualizados = await apiRequest(`/api/carritos/${carritoId}`);
      setCarrito(normalizarCarrito(datosActualizados, productos));
    } catch (err) {
      console.error(err);
    } finally {
      setOperacionEnCurso(false);
    }
  };

  const confirmarPedido = async () => {
    if (!carritoId || carrito.length === 0 || operacionEnCurso) return;
    setOperacionEnCurso(true);
    try {
      const resultado = await apiRequest(`/api/carritos/${carritoId}/compras`, {
        method: "POST",
        body: JSON.stringify({
          mesa: tipoEntrega === "salon" ? mesaSeleccionada : "Delivery a Domicilio (Rappi / Web)",
          tipo_entrega: tipoEntrega,
        }),
      });

      const nuevaCompra = {
        ...resultado,
        metodo:
          metodoPago === "saldo"
            ? "Saldo en Cuenta Devora Tottu"
            : metodoPago === "yape"
            ? "Yape Móvil QR (Validado)"
            : metodoPago === "plin"
            ? "Plin Móvil"
            : metodoPago === "tarjeta"
            ? "Tarjeta Visa / Mastercard"
            : "Efectivo al mozo / repartidor",
        mesa: tipoEntrega === "salon" ? mesaSeleccionada : "Delivery a Domicilio (Rappi / Web)",
        comprobante: comprobante === "boleta" ? "Boleta Electrónica B001-00084" : "Factura Electrónica F001-00021",
      };

      setCompraRegistrada(nuevaCompra);

      if (metodoPago === "saldo") {
        setSaldoUsuario((prev) => Math.max(0, prev - totalComanda));
      }

      await sincronizarKDS();

      const nuevo = await apiRequest("/api/carritos", { method: "POST" });
      const nuevoId = String(nuevo.carrito_id);
      window.localStorage.setItem(CLAVE_CARRITO_ID, nuevoId);
      setCarritoId(nuevoId);
      setCarrito([]);
      setMostrarModalPago(false);
    } catch (err) {
      alert("Error al confirmar pedido: " + err.message);
    } finally {
      setOperacionEnCurso(false);
    }
  };

  // CONTROL DE ROLES: Solo Chefs y Meseros pueden marcar entregado y borrar de BD
  const marcarEntregadaYBorrarBD = async (ordenId) => {
    if (!tienePermisoCocina) {
      alert("Acceso denegado: Solo el personal autorizado (Chefs o Meseros) puede marcar pedidos como entregados.");
      return;
    }

    try {
      await apiRequest(`/api/compras/${ordenId}`, {
        method: "DELETE",
      });
      setComandasKDS((prev) => prev.filter((ord) => ord.id !== ordenId));
      setNotificacion(`✓ Orden #${ordenId} entregada por ${usuario.nombre} (${usuario.rol.toUpperCase()}) y borrada de db_devora`);
      setTimeout(() => setNotificacion(""), 4000);
    } catch (err) {
      alert("Error al finalizar orden en base de datos: " + err.message);
    }
  };

  // Cambio rápido de rol para demostración pedagógica del laboratorio
  const cambiarRolRapido = (nuevoRol, nombreRol) => {
    const nuevoUsuario = {
      id: nuevoRol === "chef" ? 2 : nuevoRol === "mesero" ? 3 : 1,
      nombre: nombreRol,
      email: `${nuevoRol}@devoratottu.pe`,
      rol: nuevoRol,
    };
    setUsuario(nuevoUsuario);
    window.localStorage.setItem(CLAVE_USUARIO, JSON.stringify(nuevoUsuario));
    setNotificacion(`Rol cambiado a: ${nuevoRol.toUpperCase()} (${nombreRol})`);
    setTimeout(() => setNotificacion(""), 3000);
  };

  const guardarReserva = async (e) => {
    e.preventDefault();
    setOperacionEnCurso(true);
    try {
      const resp = await apiRequest("/api/reservaciones", {
        method: "POST",
        body: JSON.stringify(reservaForm),
      });
      setReservaConfirmada(resp.reserva || {
        ...reservaForm,
        id: resp.reserva_id || 101,
      });
      setNotificacion("¡Mesa reservada exitosamente en Devora Tottu!");
      setTimeout(() => setNotificacion(""), 3500);
    } catch (err) {
      alert("No se pudo registrar la reserva: " + err.message);
    } finally {
      setOperacionEnCurso(false);
    }
  };

  const procesarAuth = async (e) => {
    e.preventDefault();
    setOperacionEnCurso(true);
    try {
      const endpoint = modoRegistro ? "/api/auth/registro" : "/api/auth/login";
      const resp = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(formLogin),
      });
      setUsuario(resp.usuario);
      window.localStorage.setItem(CLAVE_USUARIO, JSON.stringify(resp.usuario));
      setMostrarModalLogin(false);
      setNotificacion(`Bienvenido, ${resp.usuario.nombre}`);
      setTimeout(() => setNotificacion(""), 3000);
    } catch (err) {
      alert("Error en autenticación: " + err.message);
    } finally {
      setOperacionEnCurso(false);
    }
  };

  const cerrarSesion = () => {
    window.localStorage.removeItem(CLAVE_USUARIO);
    cambiarRolRapido("cliente", "Cliente Frecuente");
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col font-sans">
      {/* Toast Notification */}
      {notificacion && (
        <div className="fixed top-5 right-5 z-50 bg-cyan-600 text-white px-5 py-3 rounded-2xl font-bold shadow-xl border border-cyan-400 flex items-center gap-2 animate-bounce">
          <span>{notificacion}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <header className="bg-white border-b border-slate-200/90 sticky top-0 z-40 shadow-xs backdrop-blur-md bg-white/95">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          
          {/* Logo del Restaurante */}
          <div
            className="flex items-center gap-3 cursor-pointer group"
            onClick={() => setVistaActual("carta")}
          >
            <div className="relative w-11 h-11 rounded-2xl overflow-hidden shadow-xs border-2 border-cyan-500 bg-cyan-50 flex items-center justify-center group-hover:scale-105 transition">
              <Image
                src="/logo_devoratottu.png"
                alt="Logo Devora Tottu"
                width={44}
                height={44}
                className="w-full h-full object-cover"
                priority
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black tracking-tight text-slate-900">
                  DEVORA <span className="text-cyan-600">TOTTU</span>
                </h1>
                <span className="text-[10px] bg-cyan-50 text-cyan-700 border border-cyan-200 px-2 py-0.5 rounded-full font-bold uppercase">
                  Nikkei & Afroperuana
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                &ldquo;El sabor que lo devora todo&rdquo;
              </p>
            </div>
          </div>

          {/* Menú de navegación principal con control visual de permisos */}
          <nav className="flex items-center gap-1 sm:gap-2 text-xs font-bold">
            <button
              onClick={() => setVistaActual("carta")}
              className={`px-3 py-2 rounded-xl transition ${
                vistaActual === "carta"
                  ? "bg-cyan-50 text-cyan-700 font-black shadow-xs border border-cyan-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              🍱 Menú & Carta
            </button>
            <button
              onClick={() => setVistaActual("reservas")}
              className={`px-3 py-2 rounded-xl transition ${
                vistaActual === "reservas"
                  ? "bg-cyan-50 text-cyan-700 font-black shadow-xs border border-cyan-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              📅 Reservar Mesa
            </button>
            <button
              onClick={() => setVistaActual("ubicacion")}
              className={`px-3 py-2 rounded-xl transition ${
                vistaActual === "ubicacion"
                  ? "bg-cyan-50 text-cyan-700 font-black shadow-xs border border-cyan-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              📍 Ubicación & Local
            </button>
            <button
              onClick={() => setVistaActual("kds")}
              className={`px-3 py-2 rounded-xl transition flex items-center gap-1.5 ${
                vistaActual === "kds"
                  ? "bg-cyan-50 text-cyan-700 font-black shadow-xs border border-cyan-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              {tienePermisoCocina ? "👨‍🍳 Cocina KDS" : "🔒 Cocina KDS"}
              <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black">
                {comandasKDS.length}
              </span>
            </button>
          </nav>

          {/* Selector Salón / Delivery & Perfil / Carrito */}
          <div className="flex items-center gap-2.5">
            <div className="hidden lg:flex items-center gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs font-semibold">
              <button
                onClick={() => setTipoEntrega("salon")}
                className={`px-2.5 py-1 rounded-xl transition ${
                  tipoEntrega === "salon"
                    ? "bg-white text-cyan-700 shadow-xs font-bold"
                    : "text-slate-600"
                }`}
              >
                🍽️ En Salón
              </button>
              <button
                onClick={() => setTipoEntrega("delivery")}
                className={`px-2.5 py-1 rounded-xl transition ${
                  tipoEntrega === "delivery"
                    ? "bg-white text-cyan-700 shadow-xs font-bold"
                    : "text-slate-600"
                }`}
              >
                🛵 Delivery
              </button>
            </div>

            {/* Badge de Rol y Usuario */}
            <div
              onClick={() => setMostrarModalLogin(true)}
              className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200/80 px-3 py-1.5 rounded-2xl border border-slate-200 text-xs cursor-pointer transition"
              title="Cambiar rol o ver perfil"
            >
              <div className={`w-6 h-6 rounded-full font-bold flex items-center justify-center text-[10px] text-white ${
                usuario.rol === "chef" ? "bg-amber-600" : usuario.rol === "mesero" ? "bg-teal-600" : "bg-cyan-600"
              }`}>
                {usuario.rol === "chef" ? "🍳" : usuario.rol === "mesero" ? "🤵" : "👤"}
              </div>
              <div className="hidden sm:block text-left">
                <div className="font-bold text-slate-800 leading-tight truncate max-w-[110px]">
                  {usuario.nombre.split(" ")[0]}
                </div>
                <div className="text-[10px] font-black uppercase text-cyan-700">
                  {usuario.rol}
                </div>
              </div>
            </div>

            {/* Botón Carrito */}
            <button
              onClick={() => setMostrarCarrito(true)}
              className="bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-white font-bold px-3.5 py-2 rounded-2xl text-xs flex items-center gap-2 shadow-md shadow-cyan-500/20 transition transform active:scale-95"
            >
              <span>🛒 Pedido</span>
              <span className="bg-white text-cyan-700 text-xs px-2 py-0.2 rounded-full font-black">
                {cantidadTotalPlatos}
              </span>
              <span className="font-black hidden sm:inline">{dinero(totalComanda)}</span>
            </button>
          </div>
        </div>
      </header>

      {/* PORTADA UNIFICADA CON IMAGEN DE FONDO COMPLETA */}
      <section 
        className="relative text-white overflow-hidden border-b border-cyan-900/30 shadow-md bg-slate-900"
        style={{
          backgroundImage: "url('/hero_banner_bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center right",
          backgroundRepeat: "no-repeat",
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/80 to-transparent"></div>

        <div className="max-w-7xl mx-auto px-6 py-12 sm:py-20 relative z-10 flex flex-col justify-center min-h-[360px] sm:min-h-[440px]">
          <div className="max-w-xl space-y-4">
            
            <div className="inline-flex items-center gap-2 bg-cyan-950/90 border border-cyan-400/40 text-cyan-300 px-3.5 py-1 rounded-full text-xs font-bold tracking-wide backdrop-blur-sm">
              <span>🥢</span>
              <span>AUTÉNTICA FUSIÓN JAPONESA - AFROPERUANA</span>
            </div>

            <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight drop-shadow-md">
              ¡SABOR JAPONÉS <br />
              <span className="bg-gradient-to-r from-cyan-400 via-teal-300 to-white bg-clip-text text-transparent">
                EN TU MESA!
              </span>
            </h2>

            <p className="text-slate-200 text-sm sm:text-base leading-relaxed drop-shadow font-normal max-w-lg">
              Los mejores makis acevichados, tiraditos al olivo, ceviches nikkei con leche de tigre y cortes de salmón fresco, elaborados al momento con los más altos estándares gastronómicos.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-3">
              <button
                onClick={() => {
                  setVistaActual("carta");
                  window.scrollTo({ top: 500, behavior: "smooth" });
                }}
                className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black px-7 py-3.5 rounded-2xl text-sm shadow-xl shadow-cyan-500/40 transition transform hover:-translate-y-0.5 flex items-center gap-2"
              >
                <span>🥢 ORDENAR AHORA</span>
                <span>→</span>
              </button>
              
              <button
                onClick={() => setVistaActual("reservas")}
                className="bg-white/15 hover:bg-white/25 text-white font-bold px-5 py-3.5 rounded-2xl text-sm border border-white/25 backdrop-blur-sm transition"
              >
                📅 Reservar Mesa
              </button>

              <button
                onClick={() => setVistaActual("ubicacion")}
                className="text-xs text-cyan-300 hover:text-white flex items-center gap-1 font-semibold pl-2 drop-shadow"
              >
                📍 Ver Ubicación en San Borja / Lima
              </button>
            </div>

            <div className="pt-2 flex items-center gap-4 text-xs font-semibold text-slate-300">
              <span className="flex items-center gap-1 bg-black/40 backdrop-blur-sm px-3 py-1 rounded-full border border-white/10">
                ⭐ 4.9 (Más de 1,200 clientes)
              </span>
              <span className="bg-cyan-900/60 backdrop-blur-sm text-cyan-200 px-3 py-1 rounded-full border border-cyan-400/20">
                🛵 Entrega Rappi 25-35 min
              </span>
            </div>

          </div>
        </div>

        {/* Barra técnica de Railway */}
        <div className="bg-cyan-950/95 border-t border-cyan-800/40 px-4 py-2 text-center text-xs text-cyan-200 flex flex-wrap items-center justify-center gap-3 font-medium backdrop-blur-sm">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>Base de Datos Oficial: <strong className="text-white">db_devora</strong></span>
          <span className="text-cyan-400">•</span>
          <span>Nube: <strong className="text-white">Railway Cloud Live (Puerto 44162)</strong></span>
          <span className="text-cyan-400">•</span>
          <span>Permisos: <strong className="text-amber-300">Solo Chefs y Meseros pueden entregar comandas</strong></span>
        </div>
      </section>

      {/* CONTENIDO PRINCIPAL POR VISTAS */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        
        {/* VISTA 1: CARTA / MENÚ */}
        {vistaActual === "carta" && (
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
                <div className="relative w-full sm:max-w-md">
                  <span className="absolute left-3.5 top-3 text-slate-400 text-sm">🔍</span>
                  <input
                    type="text"
                    placeholder="Buscar makis acevichados, ceviches, tiraditos, lomo..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs sm:text-sm focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 shadow-xs text-slate-800 placeholder-slate-400 transition"
                  />
                  {busqueda && (
                    <button
                      onClick={() => setBusqueda("")}
                      className="absolute right-3.5 top-3 text-xs text-slate-400 hover:text-slate-600"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="text-xs text-slate-500 font-semibold flex items-center gap-2">
                  <span>🍽️ Mostrando {platosFiltrados.length} creaciones Nikkei</span>
                </div>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                {categorias.map((cat) => (
                  <button
                    key={cat.id || cat.nombre}
                    onClick={() => setCategoriaSeleccionada(cat.nombre)}
                    className={`whitespace-nowrap flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition border ${
                      categoriaSeleccionada === cat.nombre
                        ? "bg-cyan-600 text-white border-cyan-600 shadow-md shadow-cyan-600/20"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300"
                    }`}
                  >
                    <span>{cat.icono}</span>
                    <span>{cat.nombre}</span>
                  </button>
                ))}
              </div>
            </div>

            {errorConexion && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-2xl text-xs flex items-center justify-between">
                <span>⚠️ {errorConexion}</span>
                <button
                  onClick={() => window.location.reload()}
                  className="bg-amber-200 hover:bg-amber-300 px-3 py-1 rounded-xl font-bold"
                >
                  Reintentar
                </button>
              </div>
            )}

            {cargandoProductos ? (
              <div className="text-center py-24 text-slate-400">
                <div className="inline-block animate-spin text-4xl mb-3">🥢</div>
                <p className="font-bold text-slate-700 text-base">Cargando carta de Devora Tottu...</p>
                <p className="text-xs text-slate-400 mt-1">Conectando a base de datos db_devora en Railway</p>
              </div>
            ) : platosFiltrados.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 shadow-xs">
                <p className="text-4xl mb-2">🍱</p>
                <p className="text-base font-bold text-slate-800">No encontramos platos con esos términos.</p>
                <p className="text-xs text-slate-500 mt-1">Prueba seleccionando otra categoría o limpiando la barra de búsqueda.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {platosFiltrados.map((plato) => {
                  const enCarrito = carrito.find((item) => item.id === plato.id);
                  return (
                    <div
                      key={plato.id}
                      onClick={() => abrirDetallePlato(plato)}
                      className="group bg-white rounded-3xl border border-slate-200/90 hover:border-cyan-400 overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-xl hover:-translate-y-1 transition duration-200 cursor-pointer"
                    >
                      <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                        <Image
                          src={imagenUrl(plato.imagen_url || plato.imagen)}
                          alt={plato.nombre}
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                          unoptimized
                          className="object-cover group-hover:scale-105 transition duration-300"
                        />
                        <div className="absolute top-3 left-3">
                          <span className="bg-white/95 backdrop-blur-xs text-cyan-800 text-[10px] font-black px-3 py-1 rounded-full shadow-xs border border-cyan-100">
                            {plato.categoria}
                          </span>
                        </div>
                        <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition">
                          <span className="bg-slate-900/80 text-white text-[10px] font-bold px-2 py-0.5 rounded-lg">
                            🔍 Toca para personalizar
                          </span>
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <h3 className="font-black text-slate-900 text-sm group-hover:text-cyan-700 transition leading-snug">
                            {plato.nombre}
                          </h3>
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {plato.descripcion}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                          <div>
                            <span className="text-[10px] text-slate-400 font-bold uppercase">Precio</span>
                            <div className="text-lg font-black text-slate-900">
                              {dinero(plato.precio)}
                            </div>
                          </div>

                          {enCarrito ? (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1.5 bg-cyan-50 border border-cyan-200 rounded-2xl p-1"
                            >
                              <button
                                onClick={(e) => modificarCantidad(e, plato.id, -1)}
                                className="w-7 h-7 flex items-center justify-center rounded-xl bg-white text-slate-800 font-bold hover:bg-slate-100 shadow-xs transition"
                              >
                                -
                              </button>
                              <span className="w-6 text-center font-black text-xs text-cyan-800">
                                {enCarrito.cantidad}
                              </span>
                              <button
                                onClick={(e) => modificarCantidad(e, plato.id, 1)}
                                className="w-7 h-7 flex items-center justify-center rounded-xl bg-cyan-600 text-white font-bold hover:bg-cyan-700 shadow-xs transition"
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={(e) => agregarRapido(e, plato)}
                              disabled={operacionEnCurso}
                              className="bg-cyan-50 hover:bg-cyan-600 text-cyan-700 hover:text-white font-black px-3.5 py-1.5 rounded-2xl text-xs flex items-center gap-1.5 border border-cyan-200 hover:border-cyan-600 transition shadow-xs"
                            >
                              <span>Pedir</span>
                              <span className="font-black text-sm">+</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* VISTA 2: RESERVA DE MESAS */}
        {vistaActual === "reservas" && (
          <div className="space-y-6 max-w-4xl mx-auto">
            <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <span className="text-xs bg-cyan-50 text-cyan-700 border border-cyan-200 px-3 py-1 rounded-full font-black uppercase">
                    Salón & Barra Nikkei
                  </span>
                  <h2 className="text-2xl font-black text-slate-900 mt-2">
                    Reserva tu Mesa en Devora Tottu
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Asegura tu lugar en nuestro salón principal, barra de sushi o terraza zen.
                  </p>
                </div>
                <div className="bg-cyan-50 text-cyan-800 px-4 py-2.5 rounded-2xl border border-cyan-200 text-xs font-bold text-center">
                  <div>Atención Salón</div>
                  <div className="text-cyan-600 font-black">12:00 PM - 11:00 PM</div>
                </div>
              </div>

              {reservaConfirmada ? (
                <div className="mt-6 bg-emerald-50 border border-emerald-200 rounded-3xl p-6 text-center space-y-4">
                  <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center text-3xl mx-auto">
                    ✓
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-emerald-900">¡Reserva Confirmada!</h3>
                    <p className="text-xs text-emerald-700 mt-1">
                      Tu solicitud ha sido guardada en la base de datos <strong>db_devora</strong> en Railway.
                    </p>
                  </div>

                  <div className="bg-white p-4 rounded-2xl border border-emerald-200 max-w-md mx-auto text-xs space-y-2 text-left">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Código de Reserva:</span>
                      <strong className="text-slate-900">#RES-{reservaConfirmada.id || "884"}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Titular:</span>
                      <strong className="text-slate-900">{reservaConfirmada.nombre_cliente}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Fecha y Hora:</span>
                      <strong className="text-slate-900">{reservaConfirmada.fecha_reserva} a las {reservaConfirmada.hora_reserva}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Mesa Asignada:</span>
                      <strong className="text-cyan-700 font-black">Mesa {reservaConfirmada.mesa_numero} ({reservaConfirmada.mesa_numero <= 4 ? "Salón Principal" : reservaConfirmada.mesa_numero <= 8 ? "Barra Sushi" : "Terraza Zen"})</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Personas:</span>
                      <strong className="text-slate-900">{reservaConfirmada.num_personas} invitados</strong>
                    </div>
                  </div>

                  <button
                    onClick={() => setReservaConfirmada(null)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-2xl text-xs transition"
                  >
                    Hacer otra reserva
                  </button>
                </div>
              ) : (
                <form onSubmit={guardarReserva} className="mt-6 space-y-6">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-2">
                      Selecciona tu Mesa en el Restaurante
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((num) => {
                        const seleccionada = reservaForm.mesa_numero === num;
                        const zona = num <= 4 ? "Salón" : num <= 8 ? "Barra" : "Terraza";
                        return (
                          <div
                            key={num}
                            onClick={() => setReservaForm({ ...reservaForm, mesa_numero: num })}
                            className={`p-3 rounded-2xl border text-center cursor-pointer transition ${
                              seleccionada
                                ? "bg-cyan-600 text-white border-cyan-600 shadow-md scale-105"
                                : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                            }`}
                          >
                            <div className="text-lg mb-1">🪑</div>
                            <div className="font-black text-xs">Mesa {num}</div>
                            <div className={`text-[10px] ${seleccionada ? "text-cyan-100" : "text-slate-400"}`}>
                              {zona}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Nombre Completo *</label>
                      <input
                        type="text"
                        required
                        value={reservaForm.nombre_cliente}
                        onChange={(e) => setReservaForm({ ...reservaForm, nombre_cliente: e.target.value })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Teléfono / WhatsApp *</label>
                      <input
                        type="tel"
                        required
                        value={reservaForm.telefono}
                        onChange={(e) => setReservaForm({ ...reservaForm, telefono: e.target.value })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Correo Electrónico</label>
                      <input
                        type="email"
                        value={reservaForm.email}
                        onChange={(e) => setReservaForm({ ...reservaForm, email: e.target.value })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Número de Personas</label>
                      <select
                        value={reservaForm.num_personas}
                        onChange={(e) => setReservaForm({ ...reservaForm, num_personas: Number(e.target.value) })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                      >
                        {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                          <option key={n} value={n}>{n} {n === 1 ? "persona" : "personas"}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Fecha de Reserva *</label>
                      <input
                        type="date"
                        required
                        value={reservaForm.fecha_reserva}
                        onChange={(e) => setReservaForm({ ...reservaForm, fecha_reserva: e.target.value })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Hora de Reserva *</label>
                      <select
                        value={reservaForm.hora_reserva}
                        onChange={(e) => setReservaForm({ ...reservaForm, hora_reserva: e.target.value })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                      >
                        {["12:30", "13:00", "13:30", "14:00", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30"].map((h) => (
                          <option key={h} value={h}>{h} hrs</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Notas especiales o Alergias</label>
                    <textarea
                      rows={2}
                      value={reservaForm.notas}
                      onChange={(e) => setReservaForm({ ...reservaForm, notas: e.target.value })}
                      placeholder="Ej: Cumpleaños, aniversario, sin mariscos para un invitado..."
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    disabled={operacionEnCurso}
                    className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-black py-3 rounded-2xl text-sm shadow-md shadow-cyan-600/20 transition"
                  >
                    {operacionEnCurso ? "Guardando en Railway..." : "✓ Confirmar y Registrar Reserva de Mesa"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* VISTA 3: UBICACIÓN & LOCAL */}
        {vistaActual === "ubicacion" && (
          <div className="space-y-6 max-w-5xl mx-auto">
            <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs">
              <span className="text-xs bg-cyan-50 text-cyan-700 border border-cyan-200 px-3 py-1 rounded-full font-black uppercase">
                Restaurante & Sede Principal
              </span>
              <h2 className="text-2xl font-black text-slate-900 mt-2">
                Visítanos en Devora Tottu
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Ambiente elegante con barra de sushi en vivo, salones privados y zona de terraza.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-6">
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-2">
                  <div className="text-2xl">📍</div>
                  <h4 className="font-black text-slate-900 text-sm">Dirección Oficial</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Av. Aviación 2850, San Borja<br />
                    (A 2 cuadras de Estación La Cultura)<br />
                    Lima, Perú
                  </p>
                </div>

                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-2">
                  <div className="text-2xl">⏰</div>
                  <h4 className="font-black text-slate-900 text-sm">Horarios de Atención</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong>Lunes a Sábado:</strong> 12:00 PM - 11:00 PM<br />
                    <strong>Domingos y Feriados:</strong> 12:00 PM - 10:00 PM<br />
                    <em>Delivery activo todo el día</em>
                  </p>
                </div>

                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-2">
                  <div className="text-2xl">📞</div>
                  <h4 className="font-black text-slate-900 text-sm">Contacto & Central</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <strong>Reservas:</strong> (01) 489-3200<br />
                    <strong>WhatsApp:</strong> +51 987 654 321<br />
                    <strong>Email:</strong> contacto@devoratottu.pe
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-3xl overflow-hidden border border-slate-200 shadow-xs relative aspect-[21/9] bg-slate-100">
                <iframe
                  title="Ubicación Devora Tottu"
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3901.442978393539!2d-77.0016629!3d-12.0886121!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x9105c7d812345679%3A0x123456789abcdef!2sAv.%20Aviaci%C3%B3n%202850%2C%20San%20Borja%2C%20Lima!5e0!3m2!1ses-419!2spe!4v1700000000000!5m2!1ses-419!2spe"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen=""
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="w-full h-full"
                ></iframe>
              </div>
            </div>
          </div>
        )}

        {/* VISTA 4: MONITOR DE COCINA KDS (PROTEGIDO POR ROL: SOLO CHEFS Y MESEROS) */}
        {vistaActual === "kds" && (
          <div className="space-y-6">
            {!tienePermisoCocina ? (
              /* PANTALLA DE ACCESO RESTRINGIDO PARA CLIENTES */
              <div className="bg-white border-2 border-amber-300 rounded-3xl p-8 max-w-2xl mx-auto text-center space-y-6 shadow-sm">
                <div className="w-16 h-16 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center text-3xl mx-auto shadow-inner">
                  🔒
                </div>
                <div>
                  <span className="text-xs bg-amber-100 text-amber-800 border border-amber-300 px-3 py-1 rounded-full font-black uppercase">
                    Área Operativa Restringida
                  </span>
                  <h3 className="text-2xl font-black text-slate-900 mt-3">
                    Acceso Exclusivo para Chefs y Meseros
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 max-w-md mx-auto leading-relaxed">
                    Por seguridad y control de comandas, los clientes no tienen autorización para modificar o eliminar pedidos en la cocina. Debes identificarte con un rol del restaurante.
                  </p>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs text-left max-w-md mx-auto space-y-2">
                  <div className="font-bold text-slate-700 mb-2">Identifícate con un rol para continuar:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      onClick={() => cambiarRolRapido("chef", "Maestro Itamae (Chef)")}
                      className="bg-amber-600 hover:bg-amber-700 text-white font-bold p-3 rounded-xl flex items-center gap-2 justify-center shadow-xs transition"
                    >
                      <span>👨‍🍳</span>
                      <span>Ingresar como Chef</span>
                    </button>
                    <button
                      onClick={() => cambiarRolRapido("mesero", "Mozo Frank (Mesero)")}
                      className="bg-teal-600 hover:bg-teal-700 text-white font-bold p-3 rounded-xl flex items-center gap-2 justify-center shadow-xs transition"
                    >
                      <span>🤵</span>
                      <span>Ingresar como Mesero</span>
                    </button>
                  </div>
                </div>

                <div>
                  <button
                    onClick={() => setVistaActual("carta")}
                    className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                  >
                    ← Volver a la Carta como Cliente
                  </button>
                </div>
              </div>
            ) : (
              /* PANTALLA KDS AUTORIZADA PARA CHEF Y MESERO */
              <>
                <div className="bg-white border border-slate-200 rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-3 py-1 rounded-full font-black uppercase text-white ${
                        usuario.rol === "chef" ? "bg-amber-600" : "bg-teal-600"
                      }`}>
                        {usuario.rol === "chef" ? "👨‍🍳 Personal: Chef / Cocina" : "🤵 Personal: Mesero / Salón"}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">({usuario.nombre})</span>
                    </div>
                    <h2 className="text-lg font-black text-slate-900 mt-1">
                      Monitor KDS de Cocina en Vivo - Devora Tottu
                    </h2>
                    <p className="text-xs text-slate-500">
                      Al presionar entregar, la orden <strong className="text-cyan-700">se elimina automáticamente de la base de datos db_devora</strong>.
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => cambiarRolRapido("cliente", "Frank Piero (Cliente)")}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1.5 rounded-xl text-xs font-semibold"
                    >
                      Cambiar a Rol Cliente
                    </button>
                    <div className="text-xs font-semibold bg-slate-100 px-4 py-2 rounded-2xl border border-slate-200 text-slate-700">
                      Comandas activas: <strong className="text-cyan-700 font-black">{comandasKDS.length}</strong>
                    </div>
                  </div>
                </div>

                {comandasKDS.length === 0 ? (
                  <div className="text-center py-20 bg-white rounded-3xl border border-slate-200 p-8 shadow-xs">
                    <p className="text-4xl mb-2">🎉</p>
                    <p className="text-base font-black text-slate-800">¡Cocina al día! No hay comandas pendientes.</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Cuando un cliente ordene desde la carta web o la app móvil, aparecerá aquí en tiempo real.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {comandasKDS.map((comanda) => (
                      <div
                        key={comanda.id}
                        className="bg-white border-2 border-slate-200 hover:border-cyan-400 rounded-3xl overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition"
                      >
                        <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                          <div>
                            <span className="text-xs font-black text-cyan-700">ORDEN #{comanda.id}</span>
                            <h4 className="text-sm font-black text-slate-900">{comanda.mesa}</h4>
                          </div>
                          <div className="text-right">
                            <span className="text-[11px] text-slate-400 block">{comanda.hora}</span>
                            <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full border bg-amber-100 text-amber-800 border-amber-300">
                              {comanda.estado || "EN PREPARACIÓN"}
                            </span>
                          </div>
                        </div>

                        <div className="p-5 flex-1">
                          <ul className="space-y-3 text-xs">
                            {(comanda.items || []).map((item, idx) => (
                              <li key={idx} className="border-b border-slate-100 pb-2.5 last:border-0 last:pb-0">
                                <div className="flex items-center justify-between font-bold text-slate-800">
                                  <span className="flex items-center gap-2">
                                    <span className="w-5 h-5 bg-cyan-100 text-cyan-800 rounded-md flex items-center justify-center font-black text-[10px]">
                                      {item.cantidad}x
                                    </span>
                                    {item.nombre}
                                  </span>
                                </div>
                                {item.personalizacion && (
                                  <span className="text-[11px] text-rose-600 italic block ml-7 mt-0.5 font-bold">
                                    ⚠️ {item.personalizacion}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-4 bg-slate-50 border-t border-slate-100">
                          <button
                            onClick={() => marcarEntregadaYBorrarBD(comanda.id)}
                            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-2.5 rounded-2xl text-xs transition shadow-xs flex items-center justify-center gap-1.5"
                          >
                            <span>✓ Entregar Pedido y Borrar de BD</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* MODAL DETALLES DEL PLATO */}
      {platoDetalle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]">
            <div className="relative aspect-[16/9] bg-slate-100 w-full shrink-0">
              <Image
                src={imagenUrl(platoDetalle.imagen_url || platoDetalle.imagen)}
                alt={platoDetalle.nombre}
                fill
                sizes="(max-width: 768px) 100vw, 500px"
                unoptimized
                className="object-cover"
              />
              <button
                onClick={() => setPlatoDetalle(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-700 flex items-center justify-center font-bold text-sm shadow-md"
              >
                ✕
              </button>
              <div className="absolute bottom-3 left-3">
                <span className="bg-white/95 text-cyan-800 text-xs font-black px-3 py-1 rounded-full shadow-xs">
                  {platoDetalle.categoria}
                </span>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-black text-slate-900">{platoDetalle.nombre}</h3>
                  <span className="text-xl font-black text-cyan-600">{dinero(platoDetalle.precio)}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {platoDetalle.descripcion}
                </p>
              </div>

              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <span>🥗</span>
                    <span>Ingredientes del Plato</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">Desmarca para quitar</span>
                </div>

                <div className="space-y-2">
                  {Object.keys(ingredientesSeleccionados).map((ing) => {
                    const activo = ingredientesSeleccionados[ing];
                    return (
                      <label
                        key={ing}
                        onClick={() => toggleIngrediente(ing)}
                        className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                          activo
                            ? "bg-white border-slate-200 text-slate-800"
                            : "bg-rose-50 border-rose-200 text-rose-700 font-semibold"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={activo}
                            onChange={() => toggleIngrediente(ing)}
                            className="w-4 h-4 accent-cyan-600 rounded"
                          />
                          <span>{ing}</span>
                        </div>
                        {!activo && (
                          <span className="text-[10px] bg-rose-200 text-rose-800 px-2 py-0.5 rounded font-black">
                            QUITADO
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nota especial para el Itamae / Cocina:
                </label>
                <input
                  type="text"
                  placeholder="Ej: poco picante, salsa teriyaki aparte..."
                  value={notaCocina}
                  onChange={(e) => setNotaCocina(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl border border-slate-200">
                  <button
                    onClick={() => setCantidadDetalle(Math.max(1, cantidadDetalle - 1))}
                    className="w-8 h-8 rounded-xl bg-white text-slate-800 font-bold hover:bg-slate-200 flex items-center justify-center"
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-black text-sm">{cantidadDetalle}</span>
                  <button
                    onClick={() => setCantidadDetalle(cantidadDetalle + 1)}
                    className="w-8 h-8 rounded-xl bg-cyan-600 text-white font-bold hover:bg-cyan-700 flex items-center justify-center"
                  >
                    +
                  </button>
                </div>

                <button
                  onClick={agregarDesdeDetalle}
                  disabled={operacionEnCurso}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-black px-6 py-3 rounded-2xl text-xs flex items-center gap-2 shadow-md shadow-cyan-600/20 transition"
                >
                  <span>Agregar al Pedido</span>
                  <span>•</span>
                  <span>{dinero(platoDetalle.precio * cantidadDetalle)}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER CARRITO */}
      {mostrarCarrito && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white w-full max-w-md h-full flex flex-col justify-between shadow-2xl animate-slideLeft">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                  <span>🛒 Mi Pedido</span>
                  <span className="text-xs bg-cyan-100 text-cyan-800 px-2 py-0.5 rounded-full font-bold">
                    {cantidadTotalPlatos} platos
                  </span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  {tipoEntrega === "salon" ? mesaSeleccionada : "Delivery Rappi / Web"}
                </p>
              </div>
              <button
                onClick={() => setMostrarCarrito(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-3">
              {carrito.length === 0 ? (
                <div className="text-center py-20 text-slate-400">
                  <p className="text-4xl mb-2">🥢</p>
                  <p className="font-bold text-slate-600 text-sm">Tu pedido está vacío</p>
                  <p className="text-xs text-slate-400 mt-1">Elige tus makis y ceviches favoritos de la carta.</p>
                </div>
              ) : (
                carrito.map((item) => (
                  <div
                    key={item.detalleId || item.id}
                    className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="flex-1">
                      <h4 className="font-bold text-slate-900 text-xs">{item.nombre}</h4>
                      <div className="text-xs text-cyan-700 font-black mt-0.5">
                        {dinero(item.precio * item.cantidad)}
                      </div>
                      {item.personalizacion && (
                        <p className="text-[10px] text-rose-600 italic font-medium mt-0.5">
                          ⚠️ {item.personalizacion}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-1">
                      <button
                        onClick={() => modificarCantidad(null, item.id, -1)}
                        className="w-6 h-6 flex items-center justify-center text-xs font-bold rounded-lg bg-slate-100 hover:bg-slate-200"
                      >
                        -
                      </button>
                      <span className="w-5 text-center text-xs font-black">{item.cantidad}</span>
                      <button
                        onClick={() => modificarCantidad(null, item.id, 1)}
                        className="w-6 h-6 flex items-center justify-center text-xs font-bold rounded-lg bg-cyan-600 text-white hover:bg-cyan-700"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {carrito.length > 0 && (
              <div className="p-4 border-t border-slate-100 bg-slate-50 space-y-3">
                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{dinero(totalComanda * 0.82)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>I.G.V. (18%)</span>
                    <span>{dinero(totalComanda * 0.18)}</span>
                  </div>
                  <div className="flex justify-between text-base font-black text-slate-900 pt-1 border-t border-slate-200">
                    <span>Total a Pagar</span>
                    <span className="text-cyan-700">{dinero(totalComanda)}</span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setMostrarCarrito(false);
                    setMostrarModalPago(true);
                  }}
                  className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-black py-3 rounded-2xl text-xs flex items-center justify-center gap-2 shadow-md shadow-cyan-600/20 transition"
                >
                  <span>Continuar con el Pago</span>
                  <span>•</span>
                  <span>{dinero(totalComanda)}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL PAGO */}
      {mostrarModalPago && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Finalizar Pago de Comanda</h3>
                <p className="text-xs text-slate-500">Monto total: <strong className="text-cyan-600">{dinero(totalComanda)}</strong></p>
              </div>
              <button
                onClick={() => setMostrarModalPago(false)}
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 font-bold text-xs"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Comprobante de Pago</label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setComprobante("boleta")}
                  className={`p-2.5 rounded-xl border font-bold transition ${
                    comprobante === "boleta" ? "bg-cyan-50 border-cyan-500 text-cyan-800" : "bg-slate-50 border-slate-200"
                  }`}
                >
                  🧾 Boleta de Venta
                </button>
                <button
                  type="button"
                  onClick={() => setComprobante("factura")}
                  className={`p-2.5 rounded-xl border font-bold transition ${
                    comprobante === "factura" ? "bg-cyan-50 border-cyan-500 text-cyan-800" : "bg-slate-50 border-slate-200"
                  }`}
                >
                  🏢 Factura con RUC
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Selecciona el Método de Pago</label>
              <div className="space-y-2 text-xs">
                {[
                  { id: "yape", label: "📱 Yape (Código QR o Celular)", desc: "Confirmación instantánea al número 987 654 321" },
                  { id: "plin", label: "⚡ Plin Interbank / BBVA / Scotiabank", desc: "Pago sin comisiones al 987 654 321" },
                  { id: "saldo", label: `💳 Saldo Devora Tottu (${dinero(saldoUsuario)})`, desc: "Débito automático desde tu cuenta de cliente" },
                  { id: "tarjeta", label: "💳 Tarjeta Débito / Crédito (Visa / Mastercard)", desc: "Procesado seguro con POS en mesa o pasarela" },
                  { id: "efectivo", label: "💵 Efectivo al Mozo / Repartidor", desc: "Pago directo contra entrega del pedido" },
                ].map((m) => (
                  <label
                    key={m.id}
                    onClick={() => setMetodoPago(m.id)}
                    className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition ${
                      metodoPago === m.id
                        ? "bg-cyan-50 border-cyan-500 text-cyan-900 shadow-xs"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="metodo"
                      checked={metodoPago === m.id}
                      onChange={() => setMetodoPago(m.id)}
                      className="mt-0.5 accent-cyan-600"
                    />
                    <div>
                      <div className="font-bold text-slate-900">{m.label}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{m.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <button
              onClick={confirmarPedido}
              disabled={operacionEnCurso}
              className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-black py-3 rounded-2xl text-xs shadow-md shadow-cyan-600/20 transition"
            >
              {operacionEnCurso ? "Procesando en db_devora..." : `✓ Pagar y Enviar a Cocina (${dinero(totalComanda)})`}
            </button>
          </div>
        </div>
      )}

      {/* MODAL COMPRA EXITOSA */}
      {compraRegistrada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center space-y-4">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center text-3xl mx-auto">
              ✓
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">¡Pedido Enviado a Cocina!</h3>
              <p className="text-xs text-slate-500 mt-1">
                La orden fue guardada exitosamente en la tabla <strong>compras</strong> de <strong>db_devora</strong>.
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-left text-xs space-y-1.5 text-slate-600">
              <div className="flex justify-between">
                <span>Orden N°:</span>
                <strong className="text-slate-900">#{compraRegistrada.compra_id || 108}</strong>
              </div>
              <div className="flex justify-between">
                <span>Comprobante:</span>
                <strong className="text-slate-900">{compraRegistrada.comprobante}</strong>
              </div>
              <div className="flex justify-between">
                <span>Método:</span>
                <strong className="text-slate-900">{compraRegistrada.metodo}</strong>
              </div>
              <div className="flex justify-between">
                <span>Destino:</span>
                <strong className="text-cyan-700 font-bold">{compraRegistrada.mesa}</strong>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1 text-sm font-black text-slate-900">
                <span>Total Pagado:</span>
                <span className="text-cyan-700">{dinero(compraRegistrada.total)}</span>
              </div>
            </div>

            <button
              onClick={() => {
                setCompraRegistrada(null);
                setVistaActual("kds");
              }}
              className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-bold py-2.5 rounded-2xl text-xs transition shadow-xs"
            >
              Ver en Monitor KDS
            </button>
          </div>
        </div>
      )}

      {/* MODAL USUARIO Y GESTIÓN DE ROLES (CHEF / MESERO / CLIENTE) */}
      {mostrarModalLogin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Control de Acceso & Roles</h3>
                <p className="text-[11px] text-slate-500">
                  Selecciona tu rol para operar el sistema del restaurante
                </p>
              </div>
              <button
                onClick={() => setMostrarModalLogin(false)}
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 font-bold text-xs"
              >
                ✕
              </button>
            </div>

            {/* Selector de Roles Rápidos */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 uppercase">
                Roles de Demostración del Laboratorio:
              </label>
              
              <div className="space-y-2">
                <div
                  onClick={() => cambiarRolRapido("chef", "Maestro Itamae (Chef)")}
                  className={`p-3 rounded-2xl border cursor-pointer flex items-center justify-between transition ${
                    usuario.rol === "chef" ? "bg-amber-50 border-amber-500 text-amber-900 shadow-xs" : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">👨‍🍳</span>
                    <div>
                      <div className="font-black text-xs">Chef / Jefe de Cocina</div>
                      <div className="text-[10px] text-slate-500">Autorizado para preparar y despachar comandas</div>
                    </div>
                  </div>
                  {usuario.rol === "chef" && <span className="text-amber-600 font-black text-xs">ACTIVO ✓</span>}
                </div>

                <div
                  onClick={() => cambiarRolRapido("mesero", "Mozo Frank (Mesero)")}
                  className={`p-3 rounded-2xl border cursor-pointer flex items-center justify-between transition ${
                    usuario.rol === "mesero" ? "bg-teal-50 border-teal-500 text-teal-900 shadow-xs" : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">🤵</span>
                    <div>
                      <div className="font-black text-xs">Mesero de Salón</div>
                      <div className="text-[10px] text-slate-500">Autorizado para entregar pedidos a mesa y finalizar en BD</div>
                    </div>
                  </div>
                  {usuario.rol === "mesero" && <span className="text-teal-600 font-black text-xs">ACTIVO ✓</span>}
                </div>

                <div
                  onClick={() => cambiarRolRapido("cliente", "Frank Piero (Cliente)")}
                  className={`p-3 rounded-2xl border cursor-pointer flex items-center justify-between transition ${
                    usuario.rol === "cliente" ? "bg-cyan-50 border-cyan-500 text-cyan-900 shadow-xs" : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">👤</span>
                    <div>
                      <div className="font-black text-xs">Cliente de la Tienda</div>
                      <div className="text-[10px] text-slate-500">Solo puede ordenar platos y reservar mesas (sin acceso a cocina)</div>
                    </div>
                  </div>
                  {usuario.rol === "cliente" && <span className="text-cyan-600 font-black text-xs">ACTIVO ✓</span>}
                </div>
              </div>
            </div>

            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 text-xs flex justify-between items-center">
              <div>
                <span className="text-slate-500">Saldo Cliente:</span>
                <strong className="text-emerald-700 ml-1.5">{dinero(saldoUsuario)}</strong>
              </div>
              <button
                onClick={() => {
                  setSaldoUsuario((p) => p + 100);
                  setNotificacion("✓ Se agregaron S/ 100 de saldo");
                  setTimeout(() => setNotificacion(""), 2500);
                }}
                className="bg-white border border-slate-200 hover:bg-slate-100 px-3 py-1 rounded-xl font-bold"
              >
                + Recargar S/ 100
              </button>
            </div>

            <button
              onClick={() => setMostrarModalLogin(false)}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 rounded-xl text-xs transition"
            >
              Listo, Cerrar
            </button>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer className="bg-slate-900 text-white mt-auto border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 py-8 sm:py-12 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
            
            <div className="space-y-3 md:col-span-1">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl overflow-hidden border border-cyan-400">
                  <Image src="/logo_devoratottu.png" alt="Logo" width={32} height={32} />
                </div>
                <h3 className="font-black text-sm tracking-wide">
                  DEVORA <span className="text-cyan-400">TOTTU</span>
                </h3>
              </div>
              <p className="text-slate-400 leading-relaxed">
                Restaurante de alta cocina Nikkei y tradición afroperuana. Los mejores makis acevichados, tiraditos y fusiones de autor en Lima.
              </p>
              <div className="text-[11px] text-cyan-400 font-semibold">
                &ldquo;El sabor que lo devora todo&rdquo;
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-black text-sm text-cyan-400">Ubicación & Contacto</h4>
              <p className="text-slate-400 leading-relaxed">
                Av. Aviación 2850, San Borja<br />
                Lima - Perú<br />
                Central: (01) 489-3200<br />
                WhatsApp: +51 987 654 321<br />
                contacto@devoratottu.pe
              </p>
            </div>

            <div className="space-y-2">
              <h4 className="font-black text-sm text-cyan-400">Despliegue Cloud</h4>
              <div className="text-slate-400 space-y-1">
                <div>BD Oficial: <strong className="text-white">db_devora</strong></div>
                <div>Hosting: <strong className="text-white">Railway Cloud Live</strong></div>
                <div>Proxy: <code className="text-cyan-300">reseau.proxy.rlwy.net:44162</code></div>
                <div>Motor: <span className="text-white">MySQL 8.0 / InnoDB</span></div>
                <div>API REST: <span className="text-white">Node.js Express (Puerto 3001)</span></div>
                <div>Frontend: <span className="text-white">Next.js 15 & React Tailwind</span></div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-black text-sm text-cyan-400">Equipo de Desarrollo</h4>
              <ul className="text-slate-400 space-y-1 leading-tight">
                <li>• <strong>Frank Piero Ccanto Huaranga</strong> (Líder / QA)</li>
                <li>• <strong>Jefferson Gomez Alvarado</strong> (Frontend Web)</li>
                <li>• <strong>Yoshan Wilian Nateros Enriquez</strong> (API REST)</li>
                <li>• <strong>Robert Frank Capcha Bartolo</strong> (DBA Railway)</li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <p>© 2026 Restaurante Devora Tottu S.A.C. Todos los derechos reservados.</p>
            <p className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>Railway Cloud MySQL Activo</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
