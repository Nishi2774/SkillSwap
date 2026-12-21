import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';
import Browse from './pages/Browse';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import StudentProfile from './pages/StudentProfile';
import Chat from './pages/Chat';
import Notifications from './pages/Notifications';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Sessions from './pages/Sessions';
import Communities from './pages/Communities';
import CommunityDetail from './pages/CommunityDetail';
import Wallet from './pages/Wallet';
import Outcomes from './pages/Outcomes';
import Challenges from './pages/Challenges';
import ChallengeDetail from './pages/ChallengeDetail';
import ChallengeWorkspace from './pages/ChallengeWorkspace';
import MyApplications from './pages/MyApplications';
import Organisations from './pages/Organisations';
import OrganisationDashboard from './pages/OrganisationDashboard';
import AdminDashboard from './pages/AdminDashboard';

const studentOnly = (el) => <ProtectedRoute roles={['student']}>{el}</ProtectedRoute>;

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/browse" element={studentOnly(<Browse />)} />
        <Route path="/dashboard" element={studentOnly(<Dashboard />)} />
        <Route path="/profile" element={studentOnly(<Profile />)} />
        <Route path="/students/:id" element={<ProtectedRoute><StudentProfile /></ProtectedRoute>} />
        <Route path="/chat" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/projects" element={studentOnly(<Projects />)} />
        <Route path="/projects/:id" element={studentOnly(<ProjectDetail />)} />
        <Route path="/sessions" element={studentOnly(<Sessions />)} />
        <Route path="/communities" element={studentOnly(<Communities />)} />
        <Route path="/communities/:id" element={studentOnly(<CommunityDetail />)} />
        <Route path="/wallet" element={studentOnly(<Wallet />)} />
        <Route path="/outcomes" element={studentOnly(<Outcomes />)} />
        <Route path="/challenges" element={<ProtectedRoute><Challenges /></ProtectedRoute>} />
        <Route path="/challenges/:id" element={<ProtectedRoute><ChallengeDetail /></ProtectedRoute>} />
        <Route path="/challenges/:id/workspace" element={<ProtectedRoute><ChallengeWorkspace /></ProtectedRoute>} />
        <Route path="/my-applications" element={studentOnly(<MyApplications />)} />
        <Route path="/organisations" element={<ProtectedRoute><Organisations /></ProtectedRoute>} />
        <Route path="/organisation" element={<ProtectedRoute roles={['organisation']}><OrganisationDashboard /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <footer className="footer">SkillSwap — Learn something. Teach something. Build something. A student-powered skill exchange starting in Pune, built with the MERN stack by Nishi Agarwal.</footer>
    </>
  );
}
