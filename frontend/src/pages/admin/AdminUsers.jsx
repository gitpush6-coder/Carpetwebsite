import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Users } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';

const roles=['superAdmin','admin','productManager','orderManager'];
export default function AdminUsers(){
 const [users,setUsers]=useState([]),[loading,setLoading]=useState(true),[search,setSearch]=useState(''),[error,setError]=useState(''),[show,setShow]=useState(false),[draft,setDraft]=useState({name:'',email:'',password:'',role:'productManager'});
 const load=useCallback(async()=>{setLoading(true);try{const {data}=await api.get('/admin/admin-users');setUsers(data.data||[]);setError('')}catch(e){setError(e.response?.data?.message||'Unable to load staff accounts.')}finally{setLoading(false)}},[]);
 useEffect(()=>{load()},[load]);
 const create=async e=>{e.preventDefault();try{await api.post('/admin/admin-users',draft);setShow(false);setDraft({name:'',email:'',password:'',role:'productManager'});await load()}catch(x){setError(x.response?.data?.message||'Unable to create account.')}};
 const update=async(user,fields)=>{try{const {data}=await api.put('/admin/admin-users/'+user._id,fields);setUsers(list=>list.map(item=>item._id===user._id?data.data:item))}catch(e){setError(e.response?.data?.message||'Unable to update account.')}};
 const filtered=users.filter(u=>(u.name+' '+u.email+' '+u.role).toLowerCase().includes(search.toLowerCase()));
 if(loading)return <Loading message="Loading admin users..."/>;
 return <section className="admin-page"><header className="admin-products-toolbar"><div><span className="admin-eyebrow">Security</span><h1>Admin Users</h1><p>Staff accounts and roles. Passwords are never displayed.</p></div><button className="admin-button" onClick={()=>setShow(true)}><Plus size={16}/> Add staff user</button></header>
 {error&&<p className="admin-inline-error" role="alert">{error}</p>}<label className="admin-search-control"><Search size={16}/><input placeholder="Search staff..." value={search} onChange={e=>setSearch(e.target.value)}/></label>
 {filtered.length?<div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead><tbody>{filtered.map(u=><tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td><select value={u.role} onChange={e=>update(u,{role:e.target.value})}>{roles.map(r=><option key={r} value={r}>{r}</option>)}</select></td><td><button className={'admin-status-pill '+(u.isActive?'status-delivered':'status-cancelled')} onClick={()=>update(u,{isActive:!u.isActive})}>{u.isActive?'Active · Deactivate':'Inactive · Activate'}</button></td></tr>)}</tbody></table></div>:<div className="admin-state-card"><Users/><p>No staff accounts match this search.</p></div>}
 {show&&<div className="admin-modal-backdrop"><form className="admin-modal admin-profile-form" onSubmit={create}><h2>Create staff account</h2><label>Name<input required minLength={2} maxLength={80} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label>Email<input required type="email" value={draft.email} onChange={e=>setDraft({...draft,email:e.target.value})}/></label><label>Temporary password<input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={draft.password} onChange={e=>setDraft({...draft,password:e.target.value})}/></label><label>Role<select value={draft.role} onChange={e=>setDraft({...draft,role:e.target.value})}>{roles.map(r=><option key={r} value={r}>{r}</option>)}</select></label><footer><button type="button" className="admin-button admin-button-muted" onClick={()=>setShow(false)}>Cancel</button><button className="admin-button">Create account</button></footer></form></div>}
 </section>;
}
