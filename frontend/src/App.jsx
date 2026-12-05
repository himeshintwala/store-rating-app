import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { Message, DetailsFields, DataTable, roleLabels, showRating, blankUser } from './components.jsx';

const basicFilters = [{key:'name',label:'Name'},{key:'email',label:'Email'},{key:'address',label:'Address'}];
const basicColumns = [{key:'name',label:'Name'},{key:'email',label:'Email'},{key:'address',label:'Address'}];
const ratingColumn = {key:'rating',label:'Overall rating',render:(row) => showRating(row.rating)};

function AuthPage({ onLogin }) {
  const [signup, setSignup] = useState(false);
  const [form, setForm] = useState({...blankUser});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setError(''); setSuccess(''); setBusy(true);
    try {
      if (signup) {
        const result = await api('/auth/signup','POST',form);
        setSignup(false); setSuccess(result.message); setForm({...blankUser,email:form.email});
      } else onLogin(await api('/auth/login','POST',{email:form.email,password:form.password}));
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <main className="auth-page"><section className="auth-intro"><div className="brand">Store Ratings</div><h1>Find stores.<br />Share your experience.</h1><p>Rate registered stores and view ratings from other customers.</p></section>
    <section className="panel auth-card"><h2>{signup ? 'Create an account' : 'Log in'}</h2><p className="muted">{signup ? 'Register as a normal user.' : 'Use the same login for all user roles.'}</p>
      <Message error={error} success={success}/><form onSubmit={submit}>
      {signup ? <DetailsFields value={form} onChange={setForm}/> : <><label>Email <input required type="email" autoComplete="username" value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})}/></label><label>Password <input required type="password" autoComplete="current-password" value={form.password} onChange={(e)=>setForm({...form,password:e.target.value})}/></label></>}
      <button disabled={busy}>{busy ? 'Please wait…' : signup ? 'Sign up' : 'Log in'}</button></form>
      <p className="auth-switch">{signup ? 'Already registered?' : 'New customer?'} <button className="text-button" disabled={busy} onClick={()=>{setSignup(!signup);setError('');setSuccess('');setForm({...blankUser});}}>{signup ? 'Log in' : 'Create an account'}</button></p>
    </section></main>;
}

function PasswordPage() {
  const [form,setForm] = useState({currentPassword:'',newPassword:'',confirm:''});
  const [error,setError] = useState(''); const [success,setSuccess] = useState(''); const [busy,setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();setError('');setSuccess('');
    if(form.newPassword!==form.confirm) return setError('New passwords do not match.');
    setBusy(true);
    try {const result=await api('/auth/password','PUT',{currentPassword:form.currentPassword,newPassword:form.newPassword});setSuccess(result.message);setForm({currentPassword:'',newPassword:'',confirm:''});}
    catch(err){setError(err.message);}finally{setBusy(false);}
  }
  return <section className="panel narrow"><h2>Change password</h2><Message error={error} success={success}/><form onSubmit={submit}>
    {Object.entries({currentPassword:'Current password',newPassword:'New password',confirm:'Confirm new password'}).map(([key,label])=><label key={key}>{label}<input required type="password" autoComplete={key==='currentPassword'?'current-password':'new-password'} value={form[key]} minLength={key==='currentPassword'?undefined:8} maxLength={key==='currentPassword'?undefined:16} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
    <small>Use 8–16 characters including one uppercase letter and one special character.</small><button disabled={busy}>{busy?'Saving…':'Update password'}</button></form></section>;
}

function AdminDashboard({ page }) {
  const [counts,setCounts] = useState(null);
  const [users,setUsers] = useState([]); const [stores,setStores] = useState([]);
  const [userForm,setUserForm] = useState({...blankUser,role:'user'});
  const [storeForm,setStoreForm] = useState({name:'',email:'',address:'',owner_id:''});
  const [error,setError] = useState(''); const [success,setSuccess] = useState(''); const [busy,setBusy] = useState(false); const [loading,setLoading] = useState(true);
  const [detail,setDetail] = useState(null); const [assignment,setAssignment] = useState(null);
  async function load() {
    const [stats,people,shops] = await Promise.all([api('/admin/dashboard'),api('/admin/users'),api('/admin/stores')]);
    setCounts(stats);setUsers(people);setStores(shops);
  }
  useEffect(()=>{load().catch(err=>setError(err.message)).finally(()=>setLoading(false));},[]);
  useEffect(()=>{setDetail(null);setAssignment(null);setError('');setSuccess('');},[page]);
  async function save(e, kind) {
    e.preventDefault();setError('');setSuccess('');setBusy(true);
    try {
      if(kind==='user') {await api('/admin/users','POST',userForm);setUserForm({...blankUser,role:'user'});}
      else {await api('/admin/stores','POST',{...storeForm,owner_id:storeForm.owner_id?Number(storeForm.owner_id):null});setStoreForm({name:'',email:'',address:'',owner_id:''});}
      setSuccess(kind==='user'?'User added successfully.':'Store added successfully.');await load();
    }catch(err){setError(err.message);}finally{setBusy(false);}
  }
  const availableOwners=(storeId)=>users.filter(u=>u.role==='owner'&&!stores.some(s=>s.owner_id===u.id&&s.id!==storeId));
  async function saveOwner(e){
    e.preventDefault();setError('');setSuccess('');setBusy(true);
    try{await api(`/admin/stores/${assignment.id}/owner`,'PUT',{owner_id:assignment.owner_id?Number(assignment.owner_id):null});setAssignment(null);setSuccess('Store owner updated.');await load();}catch(err){setError(err.message);}finally{setBusy(false);}
  }
  if(loading)return <p>Loading dashboard…</p>;
  return <><Message error={error} success={success}/>
    {page==='dashboard'&&<><div className="stats">{[['Total users',counts?.users],['Total stores',counts?.stores],['Submitted ratings',counts?.ratings]].map(([label,value])=><div className="panel stat" key={label}><span>{label}</span><strong>{value??'—'}</strong></div>)}</div><section className="panel"><h2>Overview</h2><p>Use the Users and Stores tabs to add accounts, register stores, view ratings and manage store owners.</p></section></>}
    {page==='users'&&<><section className="panel"><h2>Add user</h2><form onSubmit={e=>save(e,'user')}><div className="form-grid"><DetailsFields value={userForm} onChange={setUserForm}/><label>Role<select value={userForm.role} onChange={e=>setUserForm({...userForm,role:e.target.value})}>{Object.entries(roleLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></div><button disabled={busy}>Add user</button></form></section>
    <section className="panel"><h2>All users</h2><DataTable rows={users} filters={[...basicFilters,{key:'role',label:'Role',options:roleLabels}]} columns={[...basicColumns,{key:'role',label:'Role',render:r=>roleLabels[r.role]},{key:'details',label:'Details',sortable:false,render:r=><button className="secondary" onClick={()=>setDetail(r)}>View</button>}]}/></section>
    {detail&&<section className="panel detail"><div className="section-heading"><h2>User details</h2><button className="secondary" onClick={()=>setDetail(null)}>Close</button></div><dl><dt>Name</dt><dd>{detail.name}</dd><dt>Email</dt><dd>{detail.email}</dd><dt>Address</dt><dd>{detail.address}</dd><dt>Role</dt><dd>{roleLabels[detail.role]}</dd>{detail.role==='owner'&&<><dt>Store rating</dt><dd>{showRating(detail.rating)}</dd></>}</dl></section>}</>}
    {page==='stores'&&<><section className="panel"><h2>Add store</h2><form onSubmit={e=>save(e,'store')}><div className="form-grid"><DetailsFields value={storeForm} onChange={setStoreForm} password={false}/><label>Store owner (optional)<select value={storeForm.owner_id} onChange={e=>setStoreForm({...storeForm,owner_id:e.target.value})}><option value="">Unassigned</option>{availableOwners().map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label></div><button disabled={busy}>Add store</button></form></section>
    <section className="panel"><h2>All stores</h2><DataTable rows={stores} filters={basicFilters} columns={[...basicColumns,ratingColumn,{key:'owner_name',label:'Owner',render:r=>r.owner_name||'Unassigned'},{key:'assign',label:'Manage owner',sortable:false,render:r=><button className="secondary" onClick={()=>setAssignment({...r,owner_id:r.owner_id??''})}>Assign</button>}]}/></section>
    {assignment&&<section className="panel narrow"><h2>Assign owner</h2><p>{assignment.name}</p><form onSubmit={saveOwner}><label>Owner<select value={assignment.owner_id} onChange={e=>setAssignment({...assignment,owner_id:e.target.value})}><option value="">Unassigned</option>{availableOwners(assignment.id).map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label><div className="actions"><button disabled={busy}>Save owner</button><button type="button" className="secondary" onClick={()=>setAssignment(null)}>Cancel</button></div></form></section>}</>}
  </>;
}

function CustomerDashboard() {
  const [stores,setStores]=useState([]); const [selected,setSelected]=useState({}); const [loading,setLoading]=useState(true);
  const [error,setError]=useState(''); const [success,setSuccess]=useState(''); const [saving,setSaving]=useState(null);
  async function load(){setStores(await api('/stores'));}
  useEffect(()=>{load().catch(err=>setError(err.message)).finally(()=>setLoading(false));},[]);
  async function save(store){
    setError('');setSuccess('');setSaving(store.id);
    try{const score=Number(selected[store.id]??store.my_rating??0);await api(`/stores/${store.id}/rating`,'PUT',{score});setSuccess(`Rating saved for ${store.name}.`);setSelected(old=>{const next={...old};delete next[store.id];return next;});await load();}
    catch(err){setError(err.message);}finally{setSaving(null);}
  }
  return <section className="panel"><h2>Browse stores</h2><p className="muted">Give each store a rating from 1 to 5. You can change your rating later.</p><Message error={error} success={success}/>{loading?<p>Loading stores…</p>:<DataTable rows={stores} filters={[{key:'name',label:'Name'},{key:'address',label:'Address'}]} columns={[{key:'name',label:'Store name'},{key:'address',label:'Address'},ratingColumn,{key:'my_rating',label:'Your rating',render:r=>r.my_rating==null?'Not rated':`${r.my_rating} / 5`},{key:'action',label:'Rate store',sortable:false,render:r=><div className="rating-form"><select aria-label={`Rating for ${r.name}`} value={selected[r.id]??r.my_rating??''} onChange={e=>setSelected({...selected,[r.id]:e.target.value})}><option value="">Select</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} / 5</option>)}</select><button disabled={saving!==null||!(selected[r.id]??r.my_rating)} onClick={()=>save(r)}>{saving===r.id?'Saving…':r.my_rating==null?'Submit':'Modify'}</button></div>}]}/>}</section>;
}

function OwnerDashboard(){
  const [data,setData]=useState(null);const [error,setError]=useState('');
  useEffect(()=>{api('/owner/dashboard').then(setData).catch(err=>setError(err.message));},[]);
  return <><Message error={error}/>{!data?(!error&&<p>Loading dashboard…</p>):!data.store?<section className="panel"><h2>No store assigned</h2><p>Contact the administrator to link a store to your account.</p></section>:<><section className="panel"><h2>{data.store.name}</h2><p className="muted">{data.store.address}</p></section><div className="stats"><div className="panel stat"><span>Average rating</span><strong>{showRating(data.store.rating)}</strong></div><div className="panel stat"><span>Total ratings</span><strong>{data.store.count}</strong></div></div><section className="panel"><h2>Customers who rated your store</h2><DataTable rows={data.ratings} columns={[...basicColumns,{key:'score',label:'Rating',render:r=>`${r.score} / 5`},{key:'updated_at',label:'Last updated',render:r=>new Date(r.updated_at).toLocaleString()}]} filters={basicFilters} empty="No ratings submitted yet."/></section></>}</>;
}

export default function App(){
  const [user,setUser]=useState(null);const [loading,setLoading]=useState(true);const [page,setPage]=useState('dashboard');const [error,setError]=useState('');
  useEffect(()=>{api('/auth/me').then(setUser).catch(err=>{if(err.status!==401)setError(err.message);}).finally(()=>setLoading(false));},[]);
  function login(account){setUser(account);setPage(account.role==='user'?'browse':'dashboard');setError('');}
  async function logout(){try{await api('/auth/logout','POST');setUser(null);setError('');}catch(err){setError(err.message);}}
  if(loading)return <main className="loading">Loading Store Ratings…</main>;
  if(!user)return <><Message error={error}/><AuthPage onLogin={login}/></>;
  const tabs=user.role==='admin'?[['dashboard','Dashboard'],['users','Users'],['stores','Stores']]:user.role==='owner'?[['dashboard','Dashboard']]:[['browse','Browse stores']];
  tabs.push(['password','Change password']);
  const active=tabs.some(t=>t[0]===page)?page:tabs[0][0];
  return <><header className="topbar"><div className="brand">Store Ratings</div><div className="account"><div><strong>{user.name}</strong><small>{roleLabels[user.role]}</small></div><button className="secondary" onClick={logout}>Log out</button></div></header><div className="shell"><nav aria-label="Main navigation">{tabs.map(([key,label])=><button key={key} className={active===key?'active':''} aria-current={active===key?'page':undefined} onClick={()=>{setPage(key);setError('');}}>{label}</button>)}</nav><main className="content"><div className="page-heading"><div><h1>{tabs.find(t=>t[0]===active)?.[1]}</h1><p className="muted">{roleLabels[user.role]}</p></div></div><Message error={error}/>{active==='password'?<PasswordPage/>:user.role==='admin'?<AdminDashboard page={active}/>:user.role==='owner'?<OwnerDashboard/>:<CustomerDashboard/>}</main></div></>;
}
