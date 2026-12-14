import { Navigate, Route, Routes } from 'react-router'
import AccessGate from './components/AccessGate'
import AuthProvider from './components/AuthProvider'
import Layout from './components/Layout'
import DashboardPage from './pages/DashboardPage'
import EditUseCasePage from './pages/EditUseCasePage'
import LoginPage from './pages/LoginPage'
import ManagerReviewPage from './pages/ManagerReviewPage'
import MyUseCasesPage from './pages/MyUseCasesPage'
import NewUseCasePage from './pages/NewUseCasePage'
import NotFoundPage from './pages/NotFoundPage'
import SignUpPage from './pages/SignUpPage'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<Layout />}>
          {/* replace keeps the back button from returning to "/" and looping */}
          <Route index element={<Navigate to="/use-cases" replace />} />
          <Route element={<AccessGate allow="guest" />}>
            <Route path="login" element={<LoginPage />} />
            <Route path="signup" element={<SignUpPage />} />
          </Route>
          <Route element={<AccessGate allow="user" />}>
            <Route path="use-cases" element={<MyUseCasesPage />} />
            <Route path="use-cases/new" element={<NewUseCasePage />} />
            <Route path="use-cases/:id/edit" element={<EditUseCasePage />} />
          </Route>
          <Route element={<AccessGate allow="manager" />}>
            <Route path="review" element={<ManagerReviewPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
