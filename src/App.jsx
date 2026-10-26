import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Reportes from "./pages/Reportes";
import Ordenes from "./pages/Ordenes";
import NivelERP from "./pages/NivelERP";
import Usuarios from "./pages/Usuarios";
import NuevaOrden from "./pages/NuevaOrden";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route path="/" element={<ProtectedRoute modulo="inicio"><Dashboard /></ProtectedRoute>} />
          <Route path="/ordenes" element={<ProtectedRoute modulo="ordenes"><Ordenes /></ProtectedRoute>} />
          <Route path="/reportes" element={<ProtectedRoute modulo="reportes"><Reportes /></ProtectedRoute>} />
          <Route path="/nivel-erp" element={<ProtectedRoute modulo="nivel_erp"><NivelERP /></ProtectedRoute>} />
          <Route path="/usuarios" element={<ProtectedRoute modulo="usuarios"><Usuarios /></ProtectedRoute>} />
          <Route path="/ordenes/nueva" element={<ProtectedRoute modulo="ordenes"><NuevaOrden /></ProtectedRoute>} />
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}