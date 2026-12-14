import { Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import ManagerReviewPage from './pages/ManagerReviewPage'
import MyUseCasesPage from './pages/MyUseCasesPage'
import NotFoundPage from './pages/NotFoundPage'
import SignUpPage from './pages/SignUpPage'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* replace keeps the back button from returning to "/" and looping */}
        <Route index element={<Navigate to="/use-cases" replace />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignUpPage />} />
        <Route path="use-cases" element={<MyUseCasesPage />} />
        <Route path="review" element={<ManagerReviewPage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
