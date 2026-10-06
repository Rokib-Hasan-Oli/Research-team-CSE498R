import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Loading } from './components/ui.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Account from './pages/Account.jsx';
import Board from './pages/Board.jsx';
import Chat from './pages/Chat.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import MyWork from './pages/MyWork.jsx';
import PlanWeek from './pages/PlanWeek.jsx';
import Progress from './pages/Progress.jsx';

function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="plan/:member/:week" element={<PlanWeek />} />
        <Route path="progress" element={<Progress />} />
        <Route path="board" element={<Board />} />
        <Route path="login" element={<Login />} />
        <Route path="my-work" element={<RequireAuth><MyWork /></RequireAuth>} />
        <Route path="chat" element={<RequireAuth><Chat /></RequireAuth>} />
        <Route path="account" element={<RequireAuth><Account /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
