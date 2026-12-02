import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Reportes from "./pages/Reportes";
import Ordenes from "./pages/Ordenes";
import NuevaOrden from "./pages/NuevaOrden";
import NivelERP from "./pages/NivelERP";
import Usuarios from "./pages/Usuarios";
import Promociones from "./pages/Promociones";
import Impuestos from "./pages/Impuestos";
import Monedero from "./pages/Monedero";

const protegida = (modulo, pagina) => <ProtectedRoute modulo={modulo}>{pagina}</ProtectedRoute>;

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route path="/" element={protegida("inicio", <Dashboard />)} />
          <Route path="/ordenes" element={protegida("ordenes", <Ordenes />)} />
          <Route path="/ordenes/nueva" element={protegida("ordenes", <NuevaOrden />)} />
          <Route path="/promociones" element={protegida("promociones", <Promociones />)} />
          <Route path="/impuestos" element={protegida("impuestos", <Impuestos />)} />
          <Route path="/monedero" element={protegida("monedero", <Monedero />)} />
          <Route path="/reportes" element={protegida("reportes", <Reportes />)} />
          <Route path="/nivel-erp" element={protegida("nivel_erp", <NivelERP />)} />
          <Route path="/usuarios" element={protegida("usuarios", <Usuarios />)} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}