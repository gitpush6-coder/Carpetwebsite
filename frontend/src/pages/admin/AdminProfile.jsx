import React, { useEffect, useState } from 'react';
import { Save, KeyRound } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const AdminProfile = () => {
 const { user, token, login, logout }=useAuth(); const navigate=useNavigate();
 const [profile,setProfile]=useState({name:'',email:'',phone:'',profilePicture:''});
 const [password,setPassword]=useState({currentPassword:'',newPassword:''});
 const [notice,setNotice]=useState(''); const [error,setError]=useState('');
 useEffect(()=>setProfile({name:user?.name||'',email:user?.email||'',phone:user?.phone||'',profilePicture:user?.profilePicture||''}),[user]);
 const save=async e=>{e.preventDefault();setError('');setNotice('');try{const {data}=await api.put('/auth/profile',profile);login(data.data.user,token);setNotice('Profile saved.')}catch(x){setError(x.response?.data?.message||'Unable to save profile.')}};
 const change=async e=>{e.preventDefault();setError('');setNotice('');try{await api.put('/auth/change-password',password);logout();navigate('/login?redirect=admin');}catch(x){setError(x.response?.data?.message||'Unable to change password.')}};
 return <section className="admin-page"><header className="admin-products-toolbar"><div><span className="admin-eyebrow">Account</span><h1>My Profile</h1><p>Manage your profile and sign-in security.</p></div></header>{error&&<p className="admin-inline-error" role="alert">{error}</p>}{notice&&<p className="admin-inline-notice" role="status">{notice}</p>}
 <div className="admin-profile-grid"><form className="admin-panel admin-profile-form" onSubmit={save}><h2>Profile details</h2>{[['name','Name','text'],['email','Email','email'],['phone','Phone','tel'],['profilePicture','Profile picture URL','url']].map(([key,label,type])=><label key={key}>{label}<input type={type} required={key==='name'||key==='email'} value={profile[key]} onChange={e=>setProfile({...profile,[key]:e.target.value})}/></label>)}<button className="admin-button"><Save size={16}/> Save profile</button></form>
 <form className="admin-panel admin-profile-form" onSubmit={change}><h2><KeyRound size={18}/> Change password</h2><label>Current password<input required type="password" autoComplete="current-password" value={password.currentPassword} onChange={e=>setPassword({...password,currentPassword:e.target.value})}/></label><label>New password<input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={password.newPassword} onChange={e=>setPassword({...password,newPassword:e.target.value})}/></label><button className="admin-button">Update password</button></form></div></section>;
}; export default AdminProfile;
