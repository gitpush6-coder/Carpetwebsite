import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const AdminHeader = () => {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return <header className="admin-topbar"><span>Administration</span><div className="admin-account-menu">
    <button type="button" className="admin-account-trigger" onClick={() => setOpen(value => !value)} aria-expanded={open}>
      {user?.profilePicture ? <img src={user.profilePicture} alt="" /> : <UserRound size={18} />}
      <span>{user?.name || 'Administrator'}<small>{user?.role || 'Admin'}</small></span><ChevronDown size={15} />
    </button>
    {open && <div className="admin-account-dropdown"><Link to="/admin/profile" onClick={() => setOpen(false)}>My Profile</Link><button type="button" onClick={() => { logout(); navigate('/login?redirect=admin'); }}><LogOut size={15} /> Sign out</button></div>}
  </div></header>;
};
export default AdminHeader;
