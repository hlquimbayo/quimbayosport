import React, { useEffect, useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import { createClient } from "@supabase/supabase-js";
import { Users, ShoppingBag, Wallet, Truck, Bell, LogOut, Plus, Search, Eye, EyeOff, Menu, X, Printer, RefreshCw, LayoutDashboard, ReceiptText, Trash2, Download } from "lucide-react";

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = URL && KEY ? createClient(URL, KEY) : null;
const money = n => new Intl.NumberFormat("es-CO", { style:"currency", currency:"COP", maximumFractionDigits:0 }).format(Number(n || 0));
const today = () => { const d = new Date(); const local = new Date(d.getTime() - d.getTimezoneOffset()*60000); return local.toISOString().slice(0,10); };
const localDateTime = () => { const d = new Date(); const local = new Date(d.getTime() - d.getTimezoneOffset()*60000); return local.toISOString().slice(0,16); };
const localDateTimeFrom = value => { const d=new Date(value); if(Number.isNaN(d.getTime())) return localDateTime(); const local=new Date(d.getTime()-d.getTimezoneOffset()*60000); return local.toISOString().slice(0,16); };
const dateOnly = d => { const local = new Date(d.getTime()-d.getTimezoneOffset()*60000); return local.toISOString().slice(0,10); };
const nextQuincenalDate = () => {
  const base = new Date(`${today()}T12:00:00`);
  const year = base.getFullYear(), month = base.getMonth();
  const lastDay = new Date(year, month+1, 0).getDate();
  const candidates = [new Date(year, month, 15, 12), new Date(year, month, Math.min(30,lastDay), 12)].filter(d=>d>base).sort((a,b)=>a-b);
  return dateOnly(candidates[0] || new Date(year, month+1, 15, 12));
};
const nextWeeklyDate = dueDate => {
  const d = new Date(`${dueDate}T12:00:00`);
  const limit = new Date(`${today()}T12:00:00`);
  while (d<=limit) d.setDate(d.getDate()+7);
  return dateOnly(d);
};
const nextDueDateForSale = sale => sale.payment_mode==="quincenal" ? nextQuincenalDate() : nextWeeklyDate(sale.next_payment_date);
const getAbonoControlPeriod = (reference = new Date()) => {
  const base = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate(), 12);
  const day = base.getDate();
  let start, end, key;
  if (day <= 2) {
    const monthStart = new Date(base.getFullYear(), base.getMonth() - 1, 1, 12);
    start = new Date(monthStart.getFullYear(), monthStart.getMonth(), 15, 12);
    end = new Date(monthStart.getFullYear(), monthStart.getMonth(), 16, 12);
  } else if (day <= 16) {
    const previousMonthEnd = new Date(base.getFullYear(), base.getMonth(), 0, 12);
    start = new Date(previousMonthEnd.getFullYear(), previousMonthEnd.getMonth(), previousMonthEnd.getDate(), 12);
    end = new Date(base.getFullYear(), base.getMonth(), 2, 12);
  } else {
    start = new Date(base.getFullYear(), base.getMonth(), 15, 12);
    end = new Date(base.getFullYear(), base.getMonth(), 16, 12);
  }
  const startText = dateOnly(start);
  const endText = dateOnly(end);
  key = startText + "_" + endText;
  return { key, start: startText, end: endText };
};


export default function App() {
  const [session,setSession] = useState(null);
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [showPass,setShowPass] = useState(false);
  const [recoveryMode,setRecoveryMode] = useState(false);
  const [recoverySent,setRecoverySent] = useState(false);
  const [newPassword,setNewPassword] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [backupBusy,setBackupBusy] = useState(false);
  const [section,setSection] = useState("inicio");
  const [mobileMenu,setMobileMenu] = useState(false);
  const [customers,setCustomers] = useState([]);
  const [sales,setSales] = useState([]);
  const [payments,setPayments] = useState([]);
  const [expenses,setExpenses] = useState([]);
  const [selectedExpenseIds,setSelectedExpenseIds] = useState([]);
  const [suppliers,setSuppliers] = useState([]);
  const [reminders,setReminders] = useState([]);
  const [search,setSearch] = useState("");
  const [modal,setModal] = useState("");
  const [selectedCustomer,setSelectedCustomer] = useState(null);
  const [statusBusy,setStatusBusy] = useState(null);
  const [form,setForm] = useState({});
  const [costUnlocked,setCostUnlocked] = useState(false);
  const [costPin,setCostPin] = useState("");
  const [costPinError,setCostPinError] = useState("");
  const [ownerGateOpen,setOwnerGateOpen] = useState(false);
  const [ownerPassword,setOwnerPassword] = useState("");
  const [ownerGateError,setOwnerGateError] = useState("");
  const [ownerVerified,setOwnerVerified] = useState(false);
  const [profitFrom,setProfitFrom] = useState(today().slice(0,7)+"-01");
  const [profitTo,setProfitTo] = useState(today());
  const [customerPendingDelete,setCustomerPendingDelete] = useState(null);
  const [transactionPendingDelete,setTransactionPendingDelete] = useState(null);
  const [deleteCountdown,setDeleteCountdown] = useState(5);
  useEffect(() => {
    if (!customerPendingDelete && !transactionPendingDelete) return;
    setDeleteCountdown(5);
    const timer = window.setInterval(() => setDeleteCountdown(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [customerPendingDelete, transactionPendingDelete]);

  useEffect(() => {
    if (!supabase) return;
    const hiddenKey = "quimbayosport_hidden_at";
    const activeKey = "quimbayosport_last_active";
    let mounted = true;
    let signingOut = false;
    let idleTimer = null;
    const clearIdleTimer = () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = null;
    };
    const signOutForInactivity = async () => {
      if (signingOut) return;
      signingOut = true;
      clearIdleTimer();
      localStorage.removeItem(hiddenKey);
      localStorage.removeItem(activeKey);
      await supabase.auth.signOut({ scope: "local" });
      if (mounted) setSession(null);
    };
    const scheduleLock = () => {
      clearIdleTimer();
      localStorage.setItem(activeKey, String(Date.now()));
      if (document.visibilityState === "visible") {
        idleTimer = window.setTimeout(signOutForInactivity, 30000);
      }
    };
    const checkExpiredSession = async () => {
      const hiddenAt = Number(localStorage.getItem(hiddenKey) || 0);
      const lastActive = Number(localStorage.getItem(activeKey) || 0);
      const reference = hiddenAt || lastActive;
      if (reference > 0 && Date.now() - reference >= 30000) {
        await signOutForInactivity();
        return true;
      }
      localStorage.removeItem(hiddenKey);
      return false;
    };
    const initialize = async () => {
      const expired = await checkExpiredSession();
      if (!mounted || expired) return;
      const {data} = await supabase.auth.getSession();
      if (mounted) {
        setSession(data.session);
        scheduleLock();
      }
    };
    initialize();
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event,s) => {
      setSession(s);
      if (!s) { setOwnerVerified(false); setCostUnlocked(false); setOwnerPassword(""); setCostPin(""); }
      if(event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      if (s) scheduleLock();
      else clearIdleTimer();
    });
    const activityEvents = ["pointerdown", "pointermove", "keydown", "touchstart", "scroll", "click", "input"];
    const onActivity = () => {
      if (document.visibilityState === "visible") scheduleLock();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        clearIdleTimer();
        localStorage.setItem(hiddenKey, String(Date.now()));
      } else {
        const hiddenAt = Number(localStorage.getItem(hiddenKey) || 0);
        if (hiddenAt > 0 && Date.now() - hiddenAt >= 30000) {
          signOutForInactivity();
        } else {
          localStorage.removeItem(hiddenKey);
          scheduleLock();
        }
      }
    };
    activityEvents.forEach(event => document.addEventListener(event, onActivity, {passive:true}));
    document.addEventListener("visibilitychange", onVisibilityChange);
    const onPageHide = () => {
      clearIdleTimer();
      localStorage.setItem(hiddenKey, String(Date.now()));
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      mounted = false;
      clearIdleTimer();
      activityEvents.forEach(event => document.removeEventListener(event, onActivity));
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      subscription.unsubscribe();
    };
  },[]);


  async function loadAll() {
    setBusy(true); setError("");
    const specs = [
      ["customers",setCustomers,"full_name"],
      ["sales",setSales,"sale_at"],
      ["payments",setPayments,"paid_at"],
      ["expenses",setExpenses,"expense_at"],
      ["suppliers",setSuppliers,"name"],
      ["reminders",setReminders,"remind_at"]
    ];
    for (const [table,setter,order] of specs) {
      const {data,error:e} = await supabase.from(table).select("*").order(order,{ascending:false});
      if(e) setError(`No se pudo cargar ${table}: ${e.message}`);
      else setter(data || []);
    }
    setBusy(false);
  }

  // Cargar los registros al iniciar sesión o recuperar la sesión guardada.
  useEffect(() => {
    if (session) {
      loadAll();
    } else {
      setCustomers([]);
      setSales([]);
      setPayments([]);
      setExpenses([]);
      setSuppliers([]);
      setReminders([]);
    }
  }, [session]);

  async function sendPasswordRecovery(e) {
    e.preventDefault(); setBusy(true); setError("");
    const {error:e2} = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    if(e2) setError(`No se pudo enviar el enlace: ${e2.message}`);
    else setRecoverySent(true);
    setBusy(false);
  }
  async function updateRecoveredPassword(e) {
    e.preventDefault(); setBusy(true); setError("");
    if(newPassword.length < 8) { setError("La nueva contraseña debe tener al menos 8 caracteres."); setBusy(false); return; }
    const {error:e2} = await supabase.auth.updateUser({ password: newPassword });
    if(e2) setError(`No se pudo cambiar la contraseña: ${e2.message}`);
    else { setRecoveryMode(false); setNewPassword(""); setPassword(""); setError(""); }
    setBusy(false);
  }
  async function signIn(e) {
    e.preventDefault(); setBusy(true); setError("");
    const submittedPassword = password;
    setPassword("");
    const {error:e2} = await supabase.auth.signInWithPassword({email:email.trim(),password:submittedPassword});
    if(e2) setError("No se pudo ingresar. Revisa el correo y la contraseña.");
    setBusy(false);
  }
  async function signOut(){ await supabase.auth.signOut(); setCustomers([]); setSales([]); setPayments([]); }
  function openModal(name, initial={}) { setForm(initial); setModal(name); if(name === "venta") { setCostUnlocked(false); setCostPin(""); setCostPinError(""); } }
  async function unlockCost() {
    if (!session?.user?.email || !costPin) return;
    setBusy(true); setCostPinError("");
    const {error:reauthError} = await supabase.auth.signInWithPassword({email:session.user.email,password:costPin});
    if (reauthError) setCostPinError("Contraseña incorrecta. No se mostró el costo.");
    else { setCostUnlocked(true); setCostPin(""); setCostPinError(""); }
    setBusy(false);
  }
  async function unlockOwnerArea(e) {
    e.preventDefault();
    if (!session?.user?.email || !ownerPassword) return;
    setBusy(true); setOwnerGateError("");
    const {error:reauthError} = await supabase.auth.signInWithPassword({email:session.user.email,password:ownerPassword});
    if (reauthError) setOwnerGateError("Contraseña incorrecta. No se abrió el informe privado.");
    else { setOwnerVerified(true); setSection("ganancias"); setOwnerGateOpen(false); setOwnerPassword(""); setOwnerGateError(""); }
    setBusy(false);
  }
  async function downloadBackup() {
    if (!session?.user?.id || backupBusy) return;
    const confirmed = window.confirm("Se descargará una copia con los datos de tus clientes, ventas, abonos, gastos, proveedores y encargos. Guárdala en un lugar privado y seguro. ¿Deseas continuar?");
    if (!confirmed) return;
    setBackupBusy(true); setError("");
    try {
      const tables = ["customers","sales","payments","expenses","suppliers","reminders"];
      const results = await Promise.all(tables.map(async table => {
        const {data,error:queryError} = await supabase.from(table).select("*").order("created_at",{ascending:true});
        if (queryError) throw new Error("No se pudo respaldar "+table+": "+queryError.message);
        return [table,data || []];
      }));
      const backup = {
        application: "QUIMBAYOSPORT",
        format_version: 1,
        exported_at: new Date().toISOString(),
        user_id: session.user.id,
        tables: Object.fromEntries(results)
      };
      const blob = new Blob([JSON.stringify(backup,null,2)],{type:"application/json;charset=utf-8"});
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "Respaldo-QUIMBAYOSPORT-"+new Date().toISOString().slice(0,10)+".json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(objectUrl);
      setError("Copia de seguridad descargada. Comprueba que el archivo aparezca en Descargas y guárdalo también en otro lugar seguro.");
    } catch (backupError) {
      setError(backupError?.message || "No se pudo crear la copia de seguridad.");
    } finally {
      setBackupBusy(false);
    }
  }

  async function saveCustomer(e) {
    e.preventDefault(); setBusy(true); setError("");
    const customerData={full_name:form.full_name.trim(),address:form.address?.trim()||null,phone:form.phone?.trim()||null,notes:form.notes?.trim()||null};
    const query=form.id
      ? supabase.from("customers").update(customerData).eq("id",form.id)
      : supabase.from("customers").insert(customerData);
    const {error:e2}=await query;
    if(e2) setError(`No se pudo ${form.id?"actualizar":"guardar"} el cliente: ${e2.message}`);
    else {setModal("");setForm({});await loadAll();}
    setBusy(false);
  }
  function deleteCustomer(customer) {
    setError("");
    setCustomerPendingDelete(customer);
  }
  async function confirmDeleteCustomer() {
    if (!customerPendingDelete || deleteCountdown > 0 || busy) return;
    const customer = customerPendingDelete;
    setBusy(true); setError("");
    const {error:e} = await supabase.from("customers").update({is_deleted:true}).eq("id", customer.id);
    if (e) setError(`No se pudo eliminar el cliente: ${e.message}`);
    else {
      if (selectedCustomer?.id === customer.id) setSelectedCustomer(null);
      setCustomerPendingDelete(null);
      await loadAll();
    }
    setBusy(false);
  }
  function requestDeleteTransaction(type, record) {
    setError("");
    setTransactionPendingDelete({type, record});
  }
  async function confirmDeleteTransaction() {
    if (!transactionPendingDelete || deleteCountdown > 0 || busy) return;
    const {type, record} = transactionPendingDelete;
    setBusy(true); setError("");
    const table = type === "venta" ? "sales" : "payments";
    const {data, error:e} = await supabase.from(table).delete().eq("id", record.id).select("id");
    if (e) {
      setError(`No se pudo eliminar el ${type}: ${e.message}`);
    } else if (!data?.length) {
      setError(`No se eliminó el ${type}. Comprueba que siga existiendo y que tengas permiso para modificarlo.`);
    } else {
      setTransactionPendingDelete(null);
      await loadAll();
    }
    setBusy(false);
  }
  async function saveSale(e) {
    e.preventDefault();
    if((form.payment_mode||"semanales")!=="contado"&&!form.next_payment_date){setError("Indica la próxima fecha de pago para controlar los abonos semanales o quincenales.");return;}
    setBusy(true); setError("");
    const saleData={customer_id:form.customer_id,description:form.description||"Venta",total_amount:Number(form.total_amount),cost_amount:Number(form.cost_amount||0),payment_mode:form.payment_mode||"semanales",sale_at:form.sale_at?new Date(form.sale_at).toISOString():new Date().toISOString(),next_payment_date:form.next_payment_date||null,notes:form.notes||null};
    const query=form.id ? supabase.from("sales").update(saleData).eq("id",form.id) : supabase.from("sales").insert(saleData);
    const {error:e2}=await query;
    if(e2) setError(`No se pudo ${form.id?"actualizar":"guardar"} la venta: ${e2.message}`);
    else {setModal("");setForm({});await loadAll();}
    setBusy(false);
  }
  async function savePayment(e) {
    e.preventDefault();
    const customerId=form.customer_id || sales.find(s=>s.id===form.sale_id)?.customer_id;
    const amount=Number(form.amount), original=form.id?payments.find(p=>p.id===form.id):null;
    const available=customerId?customerBalance(customerId)+(original?Number(original.amount||0):0):0;
    if(!customerId||!Number.isFinite(amount)||amount<=0){setError("Selecciona un cliente y escribe un valor de abono válido.");return;}
    if(amount>available){setError(`El abono no puede superar el saldo total disponible de ${money(available)}.`);return;}
    setBusy(true);setError("");
    const data={customer_id:customerId,sale_id:null,amount,paid_at:form.paid_at?new Date(form.paid_at).toISOString():new Date().toISOString(),notes:form.notes||null};
    const query=form.id?supabase.from("payments").update(data).eq("id",form.id):supabase.from("payments").insert(data);
    const {error:e2}=await query;
    if(e2)setError(`No se pudo ${form.id?"actualizar":"guardar"} el abono: ${e2.message}`);
    else {
      setModal("");setForm({});await loadAll();
    }
    setBusy(false);
  }
  async function saveExpense(e) {
    e.preventDefault(); setBusy(true);
    const {error:e2} = await supabase.from("expenses").insert({description:form.description,amount:Number(form.amount),category:form.category||null,expense_at:form.expense_at?new Date(form.expense_at).toISOString():new Date().toISOString()});
    if(e2) setError(e2.message); else {setModal(""); await loadAll();}
    setBusy(false);
  }
  async function saveSupplier(e) {
    e.preventDefault(); setBusy(true);
    const {error:e2} = await supabase.from("suppliers").insert({name:form.name,phone:form.phone||null,address:form.address||null,notes:form.notes||null});
    if(e2) setError(e2.message); else {setModal(""); await loadAll();}
    setBusy(false);
  }
  async function saveReminder(e) {
    e.preventDefault(); setBusy(true);
    const {error:e2} = await supabase.from("reminders").insert({customer_id:form.customer_id||null,title:form.title,details:form.details||null,remind_at:form.remind_at?new Date(form.remind_at).toISOString():null});
    if(e2) setError(e2.message); else {setModal(""); await loadAll();}
    setBusy(false);
  }
  async function completeReminder(id,completed){const {error:e}=await supabase.from("reminders").update({completed}).eq("id",id);if(e)setError(e.message);else loadAll();}
  async function setInstallmentCurrent(sale,customer){
    setStatusBusy(sale.id); setError("");
    try {
      const nextDate=nextDueDateForSale(sale);
      const {data,error:e}=await supabase.from("sales").update({next_payment_date:nextDate}).eq("id",sale.id).select("id");
      if(e) setError(`No se pudo quitar el atraso de la cuota de ${customer.full_name}: ${e.message}`);
      else if(!data?.length) setError("No se modificó la cuota. Verifica tus permisos de acceso y vuelve a intentarlo.");
      else await loadAll();
    } catch(err) {
      setError(err?.message || "Ocurrió un error al actualizar la cuota.");
    } finally {
      setStatusBusy(null);
    }
  }

  // Conserva la acción manual de la sección independiente "Clientes atrasados".
  async function setCustomerPaymentStatus(customer,status){
    setStatusBusy(customer.id); setError("");
    try {
      const {data,error:e}=await supabase.from("customers").update({payment_status:status}).eq("id",customer.id).select("id");
      if(e) setError(`No se pudo actualizar el estado de ${customer.full_name}: ${e.message}`);
      else if(!data?.length) setError("No se guardó el cambio de estado del cliente.");
      else await loadAll();
    } catch(err) {
      setError(err?.message || "Ocurrió un error al actualizar el estado del cliente.");
    } finally {
      setStatusBusy(null);
    }
  }

  // Acción exclusiva del control "Pendientes por abonar".
  async function clearPendingAbonoAlert(customer){
    setStatusBusy(customer.id); setError("");
    try {
      const period = getAbonoControlPeriod();
      const {data,error:e}=await supabase.from("customers").update({overdue_cleared_period:period.key}).eq("id",customer.id).select("id");
      if(e) setError(`No se pudo desmarcar el atraso de abono de ${customer.full_name}: ${e.message}`);
      else if(!data?.length) setError("No se guardó el cambio. Verifica los permisos de acceso.");
      else await loadAll();
    } catch(err) {
      setError(err?.message || "Ocurrió un error al desmarcar el atraso de abono.");
    } finally {
      setStatusBusy(null);
    }
  }

  const balances = useMemo(() => {
    const paid = Object.fromEntries(sales.map(s=>[s.id,0]));
    payments.forEach(p=>paid[p.sale_id]=(paid[p.sale_id]||0)+Number(p.amount));
    return paid;
  },[sales,payments]);
  const customerTotals = useMemo(() => {
    const totals = {};
    sales.forEach(s => { totals[s.customer_id] = (totals[s.customer_id] || 0) + Number(s.total_amount || 0); });
    payments.forEach(p => { const customerId = p.customer_id || sales.find(s => s.id === p.sale_id)?.customer_id; if (customerId) totals[customerId] = (totals[customerId] || 0) - Number(p.amount || 0); });
    return totals;
  }, [sales, payments]);
  const customerBalance = customerId => Math.max(0, Number(customerTotals[customerId] || 0));
  const due = s => Math.max(0,Number(s.total_amount)-Number(balances[s.id]||0));
  const todaySales = sales.filter(s=>s.sale_at?.slice(0,10)===today()).reduce((a,s)=>a+Number(s.total_amount),0);
  const todayExpenses = expenses.filter(x=>x.expense_at?.slice(0,10)===today()).reduce((a,x)=>a+Number(x.amount),0);
  const monthExpenses = expenses.filter(x=>x.expense_at?.slice(0,7)===today().slice(0,7)).reduce((a,x)=>a+Number(x.amount),0);
  const selectedExpensesTotal = expenses.filter(x=>selectedExpenseIds.includes(x.id)).reduce((a,x)=>a+Number(x.amount),0);
  const todayProfit = sales.filter(s=>s.sale_at?.slice(0,10)===today()).reduce((a,s)=>a+Number(s.total_amount)-Number(s.cost_amount||0),0)-todayExpenses;
  const filtered = customers.filter(c=>!c.is_deleted&&`${c.full_name} ${c.phone||""} ${c.address||""}`.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>String(a.full_name||"").localeCompare(String(b.full_name||""),"es",{sensitivity:"base"}));
  const abonoControlPeriod = getAbonoControlPeriod();
  // Clientes atrasados conserva su criterio original de cuotas vencidas.
  const overdueCustomers = customers.filter(c=>{
    if(c.is_deleted || customerBalance(c.id)<=0) return false;
    const hasOverdueInstallment = sales.some(s=>s.customer_id===c.id && s.next_payment_date && s.next_payment_date<today() && ["semanales","quincenal"].includes(s.payment_mode));
    return c.payment_status==="atrasado" || hasOverdueInstallment;
  }).map(c=>({...c,overdueSales:sales.filter(s=>s.customer_id===c.id && s.next_payment_date && s.next_payment_date<today() && ["semanales","quincenal"].includes(s.payment_mode))}));
  // Control por períodos exclusivo de "Pendientes por abonar".
  const pendingAbonoCustomers = customers.filter(c=>{
    if(c.is_deleted || customerBalance(c.id)<=0) return false;
    const hasAbonoInPeriod = payments.some(p=>{
      const paymentCustomerId = p.customer_id || sales.find(s=>s.id===p.sale_id)?.customer_id;
      const paidDate = p.paid_at ? dateOnly(new Date(p.paid_at)) : "";
      return paymentCustomerId===c.id && paidDate>=abonoControlPeriod.start && paidDate<=abonoControlPeriod.end;
    });
    return !hasAbonoInPeriod && c.overdue_cleared_period!==abonoControlPeriod.key;
  });
  const salesMissingDueDate = sales.filter(s=>["semanales","quincenal"].includes(s.payment_mode)&&!s.next_payment_date&&customerBalance(s.customer_id)>0&&!customers.find(c=>c.id===s.customer_id)?.is_deleted);
  const portfolioRows = customers.map(c=>({...c,balance:customerBalance(c.id)})).filter(c=>c.balance>0).sort((a,b)=>b.balance-a.balance);
  const pendingRows = customers.filter(c=>!c.is_deleted).map(c=>{
    const customerSales=sales.filter(s=>s.customer_id===c.id);
    const totalSales=customerSales.reduce((sum,s)=>sum+Number(s.total_amount||0),0);
    const totalPaid=payments.filter(p=>(p.customer_id||sales.find(s=>s.id===p.sale_id)?.customer_id)===c.id).reduce((sum,p)=>sum+Number(p.amount||0),0);
    return {...c,totalSales,totalPaid,balance:Math.max(0,totalSales-totalPaid)};
  }).filter(c=>c.balance>0).sort((a,b)=>b.balance-a.balance);
  const totalPortfolio = portfolioRows.reduce((sum,c)=>sum+c.balance,0);
  const profitSales = sales.filter(s => {
    const day = (s.sale_at || "").slice(0,10);
    return day >= profitFrom && day <= profitTo;
  });
  const profitTotal = profitSales.reduce((sum,s)=>sum+Number(s.total_amount||0)-Number(s.cost_amount||0),0);
  const profitByDay = Object.values(profitSales.reduce((acc,s)=>{
    const day=(s.sale_at||"").slice(0,10);
    if(!acc[day]) acc[day]={period:day,sales:0,cost:0,profit:0};
    acc[day].sales+=Number(s.total_amount||0); acc[day].cost+=Number(s.cost_amount||0);
    acc[day].profit+=Number(s.total_amount||0)-Number(s.cost_amount||0);
    return acc;
  },{})).sort((a,b)=>b.period.localeCompare(a.period));
  const profitByMonth = Object.values(profitSales.reduce((acc,s)=>{
    const month=(s.sale_at||"").slice(0,7);
    if(!acc[month]) acc[month]={period:month,sales:0,cost:0,profit:0};
    acc[month].sales+=Number(s.total_amount||0); acc[month].cost+=Number(s.cost_amount||0);
    acc[month].profit+=Number(s.total_amount||0)-Number(s.cost_amount||0);
    return acc;
  },{})).sort((a,b)=>b.period.localeCompare(a.period));

  if(!supabase) return <div className="setup"><img className="brand-logo" src="/quimbayosport-logo.svg" alt="QUIMBAYOSPORT"/><h1>QUIMBAYOSPORT</h1><p>Falta configurar la conexión segura con Supabase.</p><p>En Vercel agrega las variables <b>VITE_SUPABASE_URL</b> y <b>VITE_SUPABASE_ANON_KEY</b>.</p></div>;
  if(recoveryMode) return <main className="login-wrap"><form className="login-card" onSubmit={updateRecoveredPassword}>
    <img className="brand-logo" src="/quimbayosport-logo.svg" alt="QUIMBAYOSPORT"/><p className="eyebrow">RECUPERAR ACCESO</p><h1>QUIMBAYOSPORT</h1><p className="muted">Crea una contraseña nueva para tu cuenta.</p>
    {error&&<div className="alert">{error}</div>}
    <label>Nueva contraseña<div className="password-field"><input type={showPass?"text":"password"} required minLength="8" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Mínimo 8 caracteres"/><button type="button" className="icon-btn" onClick={()=>setShowPass(!showPass)}>{showPass?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
    <button className="primary full" disabled={busy}>{busy?"Guardando…":"Guardar nueva contraseña"}</button>
  </form></main>;
  if(!session) return <main className="login-wrap"><form className="login-card" autoComplete="off" onSubmit={recoverySent?undefined:signIn}>
    <img className="brand-logo" src="/quimbayosport-logo.svg" alt="QUIMBAYOSPORT"/><p className="eyebrow">ADMINISTRACIÓN COMERCIAL</p><h1>QUIMBAYOSPORT</h1><p className="muted">Ingresa para administrar tu negocio.</p>
    {error&&<div className="alert">{error}</div>}
    {recoverySent ? <><p className="muted">Si el correo está registrado, recibirás un enlace para crear una contraseña nueva. Revisa también la carpeta de spam.</p><button type="button" className="secondary full" onClick={()=>{setRecoverySent(false);setError("");}}>Volver al ingreso</button></> : <>
    <label>Correo electrónico<input type="email" name="quimbayosport-login-email" autoComplete="off" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="tu correo"/></label>
    <label>Contraseña<div className="password-field"><input type={showPass?"text":"password"} name="quimbayosport-login-password" autoComplete="new-password" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" autoCapitalize="none" spellCheck={false} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Tu contraseña"/><button type="button" className="icon-btn" onClick={()=>setShowPass(!showPass)}>{showPass?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
    <button className="primary full" disabled={busy}>{busy?"Ingresando…":"Ingresar"}</button>
    <button type="button" className="text-btn" disabled={busy||!email.trim()} onClick={sendPasswordRecovery}>¿Olvidaste tu contraseña? Enviar enlace al correo</button>
    </>}
    <small>Acceso privado. No compartas tu contraseña.</small>
  </form></main>;

  const nav = [
    ["inicio","Resumen",LayoutDashboard],["clientes","Clientes",Users],["pendientes","Pendientes por abonar",Wallet],["ganancias","Ganancias (privado)",ReceiptText],["atrasados","Clientes atrasados",Bell],["cartera","Cartera pendiente",Wallet],["ventas","Ventas y abonos",ShoppingBag],
    ["gastos","Gastos",Wallet],["proveedores","Proveedores",Truck],["recordatorios","Encargos",Bell]
  ];
  const title = nav.find(n=>n[0]===section)?.[1] || "Resumen";
  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenu?"show":""}`}><div className="side-brand"><img className="brand-logo side-logo" src="/quimbayosport-logo.svg" alt="QUIMBAYOSPORT"/><div><b>QUIMBAYOSPORT</b><small>Panel administrativo</small></div><button className="close-menu" onClick={()=>setMobileMenu(false)}><X/></button></div>
      <nav>{nav.map(([id,label,Icon])=><button key={id} className={section===id?"nav-item active":"nav-item"} onClick={()=>{if(id==="ganancias"){setOwnerPassword("");setOwnerGateError("");setOwnerGateOpen(true);}else{setOwnerVerified(false);setSection(id);}setMobileMenu(false);setSearch("");}}><Icon size={18}/>{label}{id==="atrasados"&&overdueCustomers.length>0&&<span className="nav-count">{overdueCustomers.length}</span>}</button>)}</nav>
      <div className="side-bottom"><span>{session.user.email}</span><button className="nav-item" onClick={signOut}><LogOut size={18}/>Cerrar sesión</button></div>
    </aside>
    {mobileMenu&&<div className="scrim" onClick={()=>setMobileMenu(false)}/>}
    <main className="main-area"><header className="topbar"><button className="icon-btn mobile-toggle" onClick={()=>setMobileMenu(true)}><Menu/></button><div><span className="eyebrow">QUIMBAYOSPORT</span><h2>{title}</h2></div><button className="secondary" onClick={downloadBackup} disabled={backupBusy||busy} title="Descargar copia de seguridad"><Download size={17}/>{backupBusy?"Preparando copia…":"Respaldo"}</button><button className="icon-btn" onClick={loadAll} title="Actualizar"><RefreshCw size={18}/></button></header>
      {error&&<div className="alert page-alert">{error}<button onClick={()=>setError("")}>×</button></div>}
      {section==="inicio"&&<><div className="welcome"><div><h1>Bienvenido</h1><p>Este es el resumen de tu negocio.</p></div><span className="date-pill">{new Date().toLocaleDateString("es-CO",{weekday:"long",day:"numeric",month:"long"})}</span></div>
        <div className="stats-grid"><Stat label="Clientes registrados" value={customers.filter(c=>!c.is_deleted).length} icon={<Users/>}/><Stat label="Ventas de hoy" value={money(todaySales)} icon={<ShoppingBag/>}/><Stat label="Gastos de hoy" value={money(todayExpenses)} icon={<Wallet/>}/><Stat label="Ventas menos gastos hoy" value={money(todayProfit)} icon={<ReceiptText/>}/></div>
        <section className="panel"><div className="panel-head"><div><h3>Actividad reciente</h3><p>Últimas ventas registradas</p></div><button className="text-btn" onClick={()=>setSection("ventas")}>Ver ventas</button></div>
          {sales.slice(0,5).map(s=><div className="list-row" key={s.id}><div><b>{customers.find(c=>c.id===s.customer_id)?.full_name||"Cliente"}</b><small>{new Date(s.sale_at).toLocaleString("es-CO")}</small></div><strong>{money(s.total_amount)}</strong></div>)}
          {!sales.length&&<Empty text="Todavía no hay ventas registradas."/>}
        </section></>}
      {section==="clientes"&&<section className="panel"><div className="panel-head"><div><h3>Clientes</h3><p>Registra y consulta tus clientes.</p></div><button className="primary" onClick={()=>openModal("cliente")}><Plus size={17}/> Nuevo cliente</button></div>
        <div className="searchbox"><Search size={18}/><input placeholder="Buscar por nombre, teléfono o dirección…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <div className="table-wrap"><table><thead><tr><th>Nombre</th><th>Teléfono</th><th>Dirección</th><th>Estado</th><th>Saldo pendiente</th><th>Acciones</th></tr></thead><tbody>
          {filtered.map(c=><tr key={c.id}><td><b>{c.full_name}</b></td><td>{c.phone||"—"}</td><td>{c.address||"—"}</td><td><span className={overdueCustomers.some(x=>x.id===c.id)?"status-pill overdue":"status-pill current"}>{overdueCustomers.some(x=>x.id===c.id)?"ATRASADO":"AL DÍA"}</span></td><td>{money(customerBalance(c.id))}</td><td><div className="actions"><button className="text-btn" onClick={()=>openModal("cliente",{id:c.id,full_name:c.full_name,phone:c.phone||"",address:c.address||"",notes:c.notes||""})}>Editar</button><button className="text-btn" onClick={()=>{setSelectedCustomer(c);setSection("ventas");setSearch("");}}>Ver cuenta</button>{overdueCustomers.some(x=>x.id===c.id)?<button className="text-btn" disabled={statusBusy===c.id} onClick={()=>setCustomerPaymentStatus(c,"al_dia")}>Desmarcar atraso</button>:<button className="text-btn danger" disabled={statusBusy===c.id} onClick={()=>setCustomerPaymentStatus(c,"atrasado")}>Marcar atrasado</button>}<button className="text-btn danger" disabled={busy} onClick={()=>deleteCustomer(c)}><Trash2 size={15}/> Eliminar</button></div></td></tr>)}
        </tbody></table></div>{!filtered.length&&<Empty text="No hay clientes que coincidan con la búsqueda."/>}</section>}
      {section==="pendientes"&&<section className="panel">
        <div className="panel-head"><div><h3>Clientes con saldo por abonar</h3><p>Saldo acumulado de todas las ventas menos todos los abonos de cada cliente.</p></div><span className="overdue-total">{pendingRows.length} cliente(s)</span></div>
        <div className="stats-grid"><Stat label="Cartera por cobrar" value={money(pendingRows.reduce((sum,c)=>sum+c.balance,0))} icon={<Wallet/>}/><Stat label="Clientes pendientes" value={pendingRows.length} icon={<Users/>}/></div>
        <div className="searchbox"><Search size={18}/><input placeholder="Buscar cliente pendiente…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        {pendingRows.filter(c=>`${c.full_name} ${c.phone||""} ${c.address||""}`.toLowerCase().includes(search.toLowerCase())).map(customer=><div className="overdue-card" key={customer.id}>
          <div className="overdue-card-main"><span className={pendingAbonoCustomers.some(x=>x.id===customer.id)?"status-pill overdue":"status-pill current"}>{pendingAbonoCustomers.some(x=>x.id===customer.id)?"ATRASADO":"AL DÍA"}</span><h3>{customer.full_name}</h3><p>{customer.phone||"Sin teléfono"} · {customer.address||"Sin dirección"}</p><strong>Saldo por abonar: {money(customer.balance)}</strong><small>Total ventas: {money(customer.totalSales)} · Abonos: {money(customer.totalPaid)}</small></div>
          <div className="overdue-actions"><button className="secondary" onClick={()=>{setSelectedCustomer(customer);setSection("ventas");setSearch("");}}>Ver cuenta</button>{pendingAbonoCustomers.some(x=>x.id===customer.id)&&<button className="primary" disabled={statusBusy===customer.id||busy} onClick={()=>clearPendingAbonoAlert(customer)}>{statusBusy===customer.id?"Actualizando…":"Desmarcar atraso"}</button></div>
        </div>)}
        {!pendingRows.length&&<Empty text="¡Excelente! Todos los clientes están al día."/>}
      </section>}
      {section==="ganancias"&&ownerVerified&&<section className="panel">
        <div className="panel-head"><div><h3>Ganancias del negocio</h3><p>Ganancia bruta calculada automáticamente: valor de venta menos costo de mercancía.</p></div><span className="status-pill current">PRIVADO · SOLO PROPIETARIO</span></div>
        <div className="filter-note"><label>Desde <input type="date" value={profitFrom} onChange={e=>setProfitFrom(e.target.value)}/></label><label>Hasta <input type="date" min={profitFrom} value={profitTo} onChange={e=>setProfitTo(e.target.value)}/></label><button className="text-btn" onClick={()=>{setProfitFrom(today().slice(0,7)+"-01");setProfitTo(today());}}>Mes actual</button></div>
        <div className="stats-grid"><Stat label="Ganancia bruta del período" value={money(profitTotal)} icon={<ReceiptText/>}/><Stat label="Ventas del período" value={money(profitSales.reduce((a,s)=>a+Number(s.total_amount||0),0))} icon={<ShoppingBag/>}/><Stat label="Costo de mercancía" value={money(profitSales.reduce((a,s)=>a+Number(s.cost_amount||0),0))} icon={<Wallet/>}/><Stat label="Ventas registradas" value={profitSales.length} icon={<Users/>}/></div>
        <h3>Ganancia día por día</h3><div className="table-wrap"><table><thead><tr><th>Fecha</th><th>Ventas</th><th>Costo mercancía</th><th>Ganancia</th></tr></thead><tbody>{profitByDay.map(row=><tr key={row.period}><td>{row.period}</td><td>{money(row.sales)}</td><td>{money(row.cost)}</td><td><b>{money(row.profit)}</b></td></tr>)}</tbody></table></div>{!profitByDay.length&&<Empty text="No hay ventas en este período."/>}
        <h3>Resumen mes por mes</h3><div className="table-wrap"><table><thead><tr><th>Mes</th><th>Ventas</th><th>Costo mercancía</th><th>Ganancia</th></tr></thead><tbody>{profitByMonth.map(row=><tr key={row.period}><td>{new Date(row.period+"-02T12:00:00").toLocaleDateString("es-CO",{month:"long",year:"numeric"})}</td><td>{money(row.sales)}</td><td>{money(row.cost)}</td><td><b>{money(row.profit)}</b></td></tr>)}</tbody></table></div>{!profitByMonth.length&&<Empty text="No hay ventas para resumir por mes."/>}
        <p className="hint">Importante: este cálculo es ganancia bruta (ventas menos costo de mercancía). No descuenta gastos operativos. Para que sea exacto, registra el costo de cada venta. Los clientes no tienen acceso a este módulo.</p>
        <div className="modal-actions"><button className="secondary" onClick={()=>{setOwnerVerified(false);setSection("inicio");}}>Bloquear ganancias</button></div>
      </section>}
      {section==="atrasados"&&<section className="panel overdue-panel"><div className="panel-head"><div><h3>Clientes atrasados</h3><p>Se muestran automáticamente los clientes con cuotas semanales o quincenales vencidas y saldo pendiente. También puedes marcar un atraso manualmente. Al desmarcar a una persona, se programa su siguiente fecha de cobro sin modificar ventas, abonos ni saldos.</p></div><span className="overdue-total">{overdueCustomers.length} pendiente(s)</span></div>
        {overdueCustomers.length?overdueCustomers.map(customer=><div className="overdue-card" key={customer.id}><div className="overdue-card-main"><span className="status-pill overdue">ATRASADO</span><h3>{customer.full_name}</h3><p>{customer.address||"Sin dirección registrada"}{customer.phone?" · "+customer.phone:""}</p>{customer.overdueSales?.length>0&&<div className="overdue-installments"><small>Abonos/cuotas vencidas:</small>{customer.overdueSales.map(s=><div className="list-row" key={s.id}><div><b>{s.payment_mode==="quincenal"?"Quincenal":"Semanal"}</b><small>Vencimiento: {s.next_payment_date} · {s.description||"Venta"}</small></div><button className="secondary" disabled={statusBusy===s.id} onClick={()=>setInstallmentCurrent(s,customer)}>Desmarcar este abono</button></div>)}</div>}{!customer.overdueSales?.length&&<small>Atraso marcado manualmente</small>}<strong>Saldo pendiente: {money(customerBalance(customer.id))}</strong></div><div className="overdue-actions"><button className="secondary" onClick={()=>{setSelectedCustomer(customer);setSection("ventas");}}>Ver cuenta</button><button className="primary" disabled={statusBusy===customer.id} onClick={()=>setCustomerPaymentStatus(customer,"al_dia")}>Desmarcar solo este cliente</button></div></div>):<div className="empty">¡Excelente! No tienes clientes marcados como atrasados.</div>}
        {salesMissingDueDate.length>0&&<div className="panel" style={{marginTop:18}}><h3>Ventas que necesitan fecha de cobro</h3><p className="hint">Hay {salesMissingDueDate.length} venta(s) semanal(es) o quincenal(es) con saldo pendiente que todavía no tienen próxima fecha de pago. Edítalas para que el sistema pueda detectar el atraso automáticamente.</p>{salesMissingDueDate.slice(0,10).map(s=><div className="list-row" key={s.id}><div><b>{customers.find(c=>c.id===s.customer_id)?.full_name||"Cliente"}</b><small>{s.payment_mode==="quincenal"?"Quincenal":"Semanal"} · {s.description||"Venta"} · {money(s.total_amount)}</small></div><button className="secondary" onClick={()=>openModal("venta",{...s,id:s.id,sale_at:localDateTimeFrom(s.sale_at),total_amount:String(s.total_amount),cost_amount:String(s.cost_amount||0)})}>Asignar fecha</button></div>)}{salesMissingDueDate.length>10&&<p className="hint">Se muestran las primeras 10. Las demás puedes editarlas desde Ventas y abonos.</p>}</div>}
      </section>}
      {section==="cartera"&&<section className="panel"><div className="panel-head"><div><h3>Cartera pendiente</h3><p>Todos los saldos que tus clientes aún tienen por pagar.</p></div><button className="primary" onClick={()=>printPortfolio(portfolioRows,totalPortfolio)}><Printer size={17}/> Imprimir cartera</button></div><div className="stats-grid"><Stat label="Total de cartera pendiente" value={money(totalPortfolio)} icon={<Wallet/>}/><Stat label="Clientes con saldo" value={portfolioRows.length} icon={<Users/>}/></div><div className="table-wrap"><table><thead><tr><th>Cliente</th><th>Teléfono</th><th>Dirección</th><th>Saldo pendiente</th></tr></thead><tbody>{portfolioRows.map(c=><tr key={c.id}><td><b>{c.full_name}</b>{c.is_deleted&&<small className="muted"> · Registro archivado</small>}</td><td>{c.phone||"—"}</td><td>{c.address||"—"}</td><td><b>{money(c.balance)}</b></td></tr>)}</tbody><tfoot><tr><th colSpan="3">TOTAL PENDIENTE</th><th>{money(totalPortfolio)}</th></tr></tfoot></table></div>{!portfolioRows.length&&<Empty text="No hay cartera pendiente. Todas las ventas están pagadas."/>}<p className="hint">El informe incluye los saldos pendientes de todos los clientes registrados, incluso los archivados, para que ninguna deuda quede por fuera.</p></section>}
      {section==="ventas"&&<section className="panel"><div className="panel-head"><div><h3>Ventas y abonos</h3><p>Control de compras, pagos y saldos.</p></div><button className="primary" onClick={()=>openModal("venta",{sale_at:localDateTime()})}><Plus size={17}/> Nueva venta</button></div>
        {selectedCustomer&&<><div className="filter-note">Mostrando cuenta de <b>{selectedCustomer.full_name}</b><strong>Saldo único pendiente: {money(customerBalance(selectedCustomer.id))}</strong><button className="primary" onClick={()=>openModal("abono",{customer_id:selectedCustomer.id,paid_at:localDateTime()})}>Registrar abono</button><button className="primary" onClick={()=>shareCustomerStatement(selectedCustomer,sales,payments)}><ReceiptText size={16}/> Enviar estado de cuenta PDF</button><button className="text-btn" onClick={()=>setSelectedCustomer(null)}>Ver todas</button></div><div className="list-row"><b>Total vendido: {money(sales.filter(s=>s.customer_id===selectedCustomer.id).reduce((a,s)=>a+Number(s.total_amount||0),0))}</b><b>Total abonado: {money(payments.filter(p=>(p.customer_id||sales.find(s=>s.id===p.sale_id)?.customer_id)===selectedCustomer.id).reduce((a,p)=>a+Number(p.amount||0),0))}</b></div><h3>Abonos del cliente</h3>{payments.filter(p=>(p.customer_id||sales.find(s=>s.id===p.sale_id)?.customer_id)===selectedCustomer.id).sort((a,b)=>new Date(b.paid_at)-new Date(a.paid_at)).map(p=><div className="list-row" key={p.id}><div><b>{money(p.amount)}</b><small>{new Date(p.paid_at).toLocaleString("es-CO")} {p.notes? "· "+p.notes:""}</small></div><div className="actions"><button className="text-btn" onClick={()=>sharePaymentReceipt(p,selectedCustomer,sales,payments)}>Recibo PDF</button><button className="text-btn" onClick={()=>openModal("abono",{...p,id:p.id,customer_id:selectedCustomer.id,amount:String(p.amount),paid_at:localDateTimeFrom(p.paid_at)})}>Editar abono</button><button className="text-btn danger" onClick={()=>requestDeleteTransaction("abono",p)}>Eliminar</button></div></div>)}</>}
        <div className="table-wrap"><table><thead><tr><th>Fecha</th><th>Cliente</th><th>Detalle de la compra</th><th>Valor de la venta</th><th>Acciones</th></tr></thead><tbody>
          {sales.filter(s=>!selectedCustomer||s.customer_id===selectedCustomer.id).map(s=><tr key={s.id}><td>{new Date(s.sale_at).toLocaleDateString("es-CO")}</td><td>{customers.find(c=>c.id===s.customer_id)?.full_name||"—"}</td><td>{s.description}</td><td><b>{money(s.total_amount)}</b></td><td><div className="actions"><button className="text-btn" onClick={()=>openModal("venta",{...s,id:s.id,sale_at:localDateTimeFrom(s.sale_at),total_amount:String(s.total_amount),cost_amount:String(s.cost_amount||0)})}>Editar venta</button><button className="text-btn danger" onClick={()=>requestDeleteTransaction("venta",s)}><Trash2 size={14}/> Eliminar venta</button></div></td></tr>)}
        </tbody></table></div>{!sales.length&&<Empty text="Aún no has registrado ventas."/>}</section>}
      {section==="gastos"&&<section className="panel"><div className="panel-head"><div><h3>Gastos</h3><p>Control diario, mensual y selección de varios gastos.</p></div><button className="primary" onClick={()=>openModal("gasto")}><Plus size={17}/> Nuevo gasto</button></div><div className="stats-grid"><Stat label="Gastos de hoy" value={money(todayExpenses)} icon={<Wallet/>}/><Stat label="Gastos de este mes" value={money(monthExpenses)} icon={<ReceiptText/>}/></div><div className="filter-note">Seleccionados: <b>{selectedExpenseIds.length}</b> · Total seleccionado: <b>{money(selectedExpensesTotal)}</b><button className="text-btn" onClick={()=>setSelectedExpenseIds([])}>Limpiar selección</button></div><div className="table-wrap"><table><thead><tr><th>Elegir</th><th>Fecha</th><th>Descripción</th><th>Categoría</th><th>Valor</th></tr></thead><tbody>{expenses.map(x=><tr key={x.id}><td><input type="checkbox" checked={selectedExpenseIds.includes(x.id)} onChange={e=>setSelectedExpenseIds(ids=>e.target.checked?[...ids,x.id]:ids.filter(id=>id!==x.id))}/></td><td>{new Date(x.expense_at).toLocaleString("es-CO")}</td><td>{x.description}</td><td>{x.category||"—"}</td><td><b>{money(x.amount)}</b></td></tr>)}</tbody></table></div>{!expenses.length&&<Empty text="No hay gastos registrados."/>}</section>}
      {section==="proveedores"&&<section className="panel"><div className="panel-head"><div><h3>Proveedores</h3><p>Contactos de tus proveedores.</p></div><button className="primary" onClick={()=>openModal("proveedor")}><Plus size={17}/> Nuevo proveedor</button></div>{suppliers.map(x=><div className="list-row" key={x.id}><div><b>{x.name}</b><small>{x.phone||"Sin teléfono"} · {x.address||"Sin dirección"}</small></div></div>)}{!suppliers.length&&<Empty text="Todavía no hay proveedores registrados."/>}</section>}
      {section==="recordatorios"&&<section className="panel"><div className="panel-head"><div><h3>Encargos y recordatorios</h3><p>Seguimiento de pendientes por cliente.</p></div><button className="primary" onClick={()=>openModal("recordatorio")}><Plus size={17}/> Nuevo encargo</button></div>{reminders.map(r=><div className="list-row" key={r.id}><div><b className={r.completed?"done":""}>{r.title}</b><small>{customers.find(c=>c.id===r.customer_id)?.full_name||"General"} · {r.remind_at?new Date(r.remind_at).toLocaleString("es-CO"):"Sin fecha"}{r.details?` · ${r.details}`:""}</small></div><label className="checkline"><input type="checkbox" checked={r.completed} onChange={e=>completeReminder(r.id,e.target.checked)}/> Hecho</label></div>)}{!reminders.length&&<Empty text="No hay encargos pendientes."/>}</section>}
      <footer>QUIMBAYOSPORT · Tus datos se guardan en tu base de datos privada.</footer>
    </main>
    {ownerGateOpen&&<div className="modal-backdrop"><form className="modal" onSubmit={unlockOwnerArea}><div className="modal-head"><h3>Acceso privado del propietario</h3><button type="button" className="icon-btn" onClick={()=>setOwnerGateOpen(false)}><X/></button></div><p>Por seguridad, confirma la contraseña de tu cuenta para consultar las ganancias. Esta verificación se realiza con Supabase, no con una clave guardada en la aplicación.</p>{ownerGateError&&<div className="alert">{ownerGateError}</div>}<label className="field">Contraseña de tu cuenta<input type="password" autoComplete="current-password" placeholder="Contraseña de acceso" required value={ownerPassword} onChange={e=>setOwnerPassword(e.target.value)}/></label><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setOwnerGateOpen(false)}>Cancelar</button><button className="primary" disabled={busy}>{busy?"Verificando…":"Ver ganancias"}</button></div></form></div>}
    {customerPendingDelete&&<div className="modal-backdrop" role="presentation"><section className="modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-customer-title">
      <div className="modal-head"><h3 id="delete-customer-title">Advertencia: eliminar cliente</h3><button type="button" className="icon-btn" disabled={busy} onClick={()=>setCustomerPendingDelete(null)}><X/></button></div>
      <p>Vas a retirar a <b>{customerPendingDelete.full_name}</b> de tu lista de clientes activos.</p>
      <p>Este cliente tiene <b>{sales.filter(s=>s.customer_id===customerPendingDelete.id).length} venta(s)</b> y un saldo pendiente de <b>{money(customerBalance(customerPendingDelete.id))}</b>.</p>
      <div className="alert">El cliente dejará de aparecer en la lista activa y no podrás seleccionarlo para nuevas ventas. Sus ventas, abonos, saldo pendiente y encargos se conservarán vinculados a su registro histórico. No se borrarán los movimientos ni se perderá el historial. Esta acción no se puede deshacer desde la aplicación.</div>
      <p className="hint">Lee la advertencia. Podrás confirmar en {deleteCountdown} segundo(s).</p>
      <div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setCustomerPendingDelete(null)}>Cancelar</button><button type="button" className="primary" disabled={busy||deleteCountdown>0} onClick={confirmDeleteCustomer}>{busy?"Eliminando…":deleteCountdown>0?`Espera ${deleteCountdown} s`:"Confirmar eliminación"}</button></div>
    </section></div>}
    {transactionPendingDelete&&<div className="modal-backdrop" role="presentation"><section className="modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-transaction-title">
      <div className="modal-head"><h3 id="delete-transaction-title">Advertencia: eliminar {transactionPendingDelete.type}</h3><button type="button" className="icon-btn" disabled={busy} onClick={()=>setTransactionPendingDelete(null)}><X/></button></div>
      {transactionPendingDelete.type==="abono"?<><p>Vas a eliminar el abono de <b>{money(transactionPendingDelete.record.amount)}</b> registrado el <b>{new Date(transactionPendingDelete.record.paid_at).toLocaleString("es-CO")}</b>.</p><p>Este valor se descontará de lo abonado y el saldo pendiente de la venta se actualizará.</p></>:<><p>Vas a eliminar la venta <b>{transactionPendingDelete.record.description||"Venta"}</b> por <b>{money(transactionPendingDelete.record.total_amount)}</b>, del cliente <b>{customers.find(c=>c.id===transactionPendingDelete.record.customer_id)?.full_name||"—"}</b>.</p><p>Esta venta tiene <b>{payments.filter(p=>p.sale_id===transactionPendingDelete.record.id).length} abono(s)</b> asociados.</p><div className="alert">Al confirmar, también se eliminarán todos los abonos asociados a esta venta. El saldo de cartera y los informes se actualizarán. Esta acción no se puede deshacer desde la aplicación.</div></>}
      <p className="hint">Por seguridad, podrás confirmar en {deleteCountdown} segundo(s).</p>
      <div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setTransactionPendingDelete(null)}>Cancelar</button><button type="button" className="primary" disabled={busy||deleteCountdown>0} onClick={confirmDeleteTransaction}>{busy?"Eliminando…":deleteCountdown>0?`Espera ${deleteCountdown} s`:"Confirmar eliminación"}</button></div>
    </section></div>}
    {modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal("");}}><form className="modal" onSubmit={modal==="cliente"?saveCustomer:modal==="venta"?saveSale:modal==="abono"?savePayment:modal==="gasto"?saveExpense:modal==="proveedor"?saveSupplier:saveReminder}>
      <div className="modal-head"><h3>{modal==="cliente"?(form.id?"Editar cliente":"Nuevo cliente"):modal==="venta"?(form.id?"Editar venta":"Registrar venta"):modal==="abono"?(form.id?"Editar abono":"Registrar abono"):({gasto:"Registrar gasto",proveedor:"Nuevo proveedor",recordatorio:"Nuevo encargo"})[modal]}</h3><button type="button" className="icon-btn" onClick={()=>setModal("")}><X/></button></div>
      {modal==="cliente"&&<><Field label="Nombre completo" required value={form.full_name||""} onChange={v=>setForm({...form,full_name:v})}/><Field label="Teléfono" value={form.phone||""} onChange={v=>setForm({...form,phone:v})}/><Field label="Dirección" value={form.address||""} onChange={v=>setForm({...form,address:v})}/><Field label="Notas" value={form.notes||""} onChange={v=>setForm({...form,notes:v})}/></>}
      {modal==="venta"&&<><SelectField label="Cliente" required value={form.customer_id||""} onChange={v=>setForm({...form,customer_id:v})} options={customers.filter(c=>!c.is_deleted).map(c=>[c.id,c.full_name])}/><Field label="Descripción" value={form.description||"Venta"} onChange={v=>setForm({...form,description:v})}/><Field label="Valor total" required type="number" min="1" value={form.total_amount||""} onChange={v=>setForm({...form,total_amount:v})}/><div className="field"><span>Costo de la mercancía</span>{costUnlocked?<input type="number" min="0" aria-label="Valor del costo" placeholder="Valor del costo" value={form.cost_amount||""} onChange={e=>setForm({...form,cost_amount:e.target.value})}/>:<><div aria-label="Costo oculto" style={{padding:"12px",border:"1px solid var(--border, #d8deea)",borderRadius:"10px",letterSpacing:"4px"}}>••••••••</div><div style={{display:"flex",gap:"8px",marginTop:"8px"}}><input type="password" autoComplete="current-password" placeholder="Contraseña de tu cuenta" value={costPin} onChange={e=>{setCostPin(e.target.value);setCostPinError("");}}/><button type="button" className="secondary" onClick={unlockCost}>Ver costo</button></div>{costPinError&&<small className="danger">{costPinError}</small>}<small className="hint">El costo permanecerá oculto hasta confirmar tu contraseña de acceso.</small></>}</div><Field label="Fecha y hora de la venta" type="datetime-local" required value={form.sale_at||localDateTime()} onChange={v=>setForm({...form,sale_at:v})}/><p className="hint">Si es una venta anterior, cambia aquí la fecha y hora en que realmente se realizó.</p><SelectField label="Modalidad de pago" value={form.payment_mode||"semanales"} onChange={v=>setForm({...form,payment_mode:v})} options={[["semanales","Semanales"],["quincenal","Quincenal"],["contado","De contado"]]}/><Field label="Próxima fecha de pago" type="date" required={(form.payment_mode||"semanales")!=="contado"} value={form.next_payment_date||""} onChange={v=>setForm({...form,next_payment_date:v})}/></>}
      {modal==="abono"&&<><SelectField label="Cliente" required value={form.customer_id||sales.find(s=>s.id===form.sale_id)?.customer_id||""} onChange={v=>setForm({...form,customer_id:v})} options={customers.filter(c=>!c.is_deleted&&customerBalance(c.id)>0).map(c=>[c.id,`${c.full_name} · saldo total ${money(customerBalance(c.id))}`])}/><Field label="Valor del abono" required type="number" min="1" value={form.amount||""} onChange={v=>setForm({...form,amount:v})}/><Field label="Fecha y hora del abono" type="datetime-local" value={form.paid_at||localDateTime()} onChange={v=>setForm({...form,paid_at:v})}/><Field label="Observaciones" value={form.notes||""} onChange={v=>setForm({...form,notes:v})}/></>}
      {modal==="gasto"&&<><Field label="Descripción" required value={form.description||""} onChange={v=>setForm({...form,description:v})}/><Field label="Valor" required type="number" min="1" value={form.amount||""} onChange={v=>setForm({...form,amount:v})}/><Field label="Categoría" value={form.category||""} onChange={v=>setForm({...form,category:v})}/><Field label="Fecha y hora" type="datetime-local" value={form.expense_at||localDateTime()} onChange={v=>setForm({...form,expense_at:v})}/></>}
      {modal==="proveedor"&&<><Field label="Nombre" required value={form.name||""} onChange={v=>setForm({...form,name:v})}/><Field label="Teléfono" value={form.phone||""} onChange={v=>setForm({...form,phone:v})}/><Field label="Dirección" value={form.address||""} onChange={v=>setForm({...form,address:v})}/><Field label="Notas" value={form.notes||""} onChange={v=>setForm({...form,notes:v})}/></>}
      {modal==="recordatorio"&&<><Field label="Título del encargo" required value={form.title||""} onChange={v=>setForm({...form,title:v})}/><SelectField label="Cliente (opcional)" value={form.customer_id||""} onChange={v=>setForm({...form,customer_id:v})} options={customers.filter(c=>!c.is_deleted).map(c=>[c.id,c.full_name])}/><Field label="Detalle" value={form.details||""} onChange={v=>setForm({...form,details:v})}/><Field label="Fecha y hora para recordar" type="datetime-local" value={form.remind_at||""} onChange={v=>setForm({...form,remind_at:v})}/></>}
      <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal("")}>Cancelar</button><button className="primary" disabled={busy}>{busy?"Guardando…":"Guardar"}</button></div>
      {modal==="venta"&&!customers.length&&<p className="hint">Primero registra un cliente en el módulo Clientes.</p>}
    </form></div>}
  </div>;
}
function Stat({label,value,icon}){return <div className="stat-card"><div className="stat-icon">{icon}</div><span>{label}</span><strong>{value}</strong></div>}
function Empty({text}){return <div className="empty">{text}</div>}
function Field({label,value,onChange,type="text",required=false,min}){return <label className="field">{label}<input type={type} required={required} min={min} value={value} onChange={e=>onChange(e.target.value)}/></label>}
function SelectField({label,value,onChange,options,required=false}){return <label className="field">{label}<select required={required} value={value} onChange={e=>onChange(e.target.value)}><option value="">Selecciona…</option>{options.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>}
function receiptText(sale,customers,payments){
  const customerName=customers.find(c=>c.id===sale.customer_id)?.full_name||"Cliente";
  const related=payments.filter(p=>p.sale_id===sale.id).sort((a,b)=>new Date(a.paid_at)-new Date(b.paid_at));
  const paid=related.reduce((sum,p)=>sum+Number(p.amount),0);
  const balance=Math.max(0,Number(sale.total_amount)-paid);
  const status=balance===0?"CANCELADA":"SALDO PENDIENTE";
  const lines=related.length?related.map(p=>`• ${new Date(p.paid_at).toLocaleString("es-CO")}: ${money(p.amount)}`).join("\n"):"Sin abonos registrados";
  return {customerName,paid,balance,status,lines,text:`QUIMBAYOSPORT\n${balance===0?"COMPROBANTE DE VENTA CANCELADA":"ESTADO DE CUENTA"}\nCliente: ${customerName}\nFecha de venta: ${new Date(sale.sale_at).toLocaleString("es-CO")}\nDetalle: ${sale.description||"Venta"}\nTotal: ${money(sale.total_amount)}\nAbonado: ${money(paid)}\nSaldo pendiente: ${money(balance)}\nEstado: ${status}\nAbonos:\n${lines}`};
}
function printReceipt(sale,customers,payments=[]){
  const r=receiptText(sale,customers,payments);
  const html=`<html><head><meta charset="UTF-8"><title>Comprobante QUIMBAYOSPORT</title><style>body{font:16px Arial;padding:36px;color:#18243a}.brand{font-size:24px;font-weight:bold;letter-spacing:2px}.water{position:fixed;top:42%;left:8%;font-size:42px;color:#f7f9fc;transform:rotate(-28deg);z-index:-1;font-weight:700;opacity:1}hr{border:0;border-top:1px solid #ddd;margin:24px 0}.total{font-size:20px;font-weight:bold}.history{white-space:pre-line;line-height:1.7}</style></head><body><div class="water">QUIMBAYOSPORT</div><div class="brand">QUIMBAYOSPORT</div><p>${r.balance===0?"Comprobante de venta cancelada":"Estado de cuenta y recibo"}</p><hr/><p>Fecha de venta: ${new Date(sale.sale_at).toLocaleString("es-CO")}</p><p>Cliente: ${r.customerName}</p><p>Detalle: ${sale.description||"Venta"}</p><p>Total: ${money(sale.total_amount)}</p><p>Abonado: ${money(r.paid)}</p><p class="total">Saldo pendiente: ${money(r.balance)}</p><p>Estado: ${r.status}</p><hr/><b>Historial de abonos</b><div class="history">${r.lines}</div><script>window.print()<\/script></body></html>`;
  const w=window.open("","_blank"); if(w){w.document.write(html);w.document.close();}
}
function printPortfolio(rows,total){
  const doc=new jsPDF({orientation:"portrait",unit:"mm",format:"a4"});
  const pageWidth=doc.internal.pageSize.getWidth(),pageHeight=doc.internal.pageSize.getHeight();
  const left=14,right=pageWidth-14,generatedAt=new Date().toLocaleString("es-CO");
  const currency=value=>money(value).replace(/\\u00a0/g," ");
  let y=0;
  const header=()=>{
    doc.setFillColor(20,45,82);doc.rect(0,0,pageWidth,34,"F");
    doc.setTextColor(255,255,255);doc.setFont("helvetica","bold");doc.setFontSize(18);doc.text("QUIMBAYOSPORT",left,15);
    doc.setFont("helvetica","normal");doc.setFontSize(10);doc.text("INFORME DE CARTERA PENDIENTE",left,24);
    doc.setTextColor(246,248,251);doc.setFont("helvetica","bold");doc.setFontSize(25);doc.text("QUIMBAYOSPORT",pageWidth/2,pageHeight/2,{align:"center",angle:-28});
    doc.setTextColor(35,45,60);y=44;
  };
  const tableHeader=()=>{
    doc.setFillColor(239,243,248);doc.rect(left,y,right-left,9,"F");
    doc.setFont("helvetica","bold");doc.setFontSize(8);doc.setTextColor(45,55,70);
    doc.text("CLIENTE",left+2,y+6);doc.text("TELÉFONO",86,y+6);doc.text("DIRECCIÓN",112,y+6);doc.text("SALDO",right-2,y+6,{align:"right"});y+=12;
  };
  header();
  doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(90,100,115);doc.text("Generado: "+generatedAt,left,y);y+=9;
  doc.setFillColor(241,245,249);doc.roundedRect(left,y,right-left,22,2,2,"F");
  doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(90,100,115);doc.text("TOTAL DE CARTERA PENDIENTE",left+4,y+7);
  doc.setFont("helvetica","bold");doc.setFontSize(17);doc.setTextColor(20,45,82);doc.text(currency(total),left+4,y+16);
  doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(90,100,115);doc.text(rows.length+" cliente(s) con saldo pendiente",right-4,y+13,{align:"right"});
  y+=30;tableHeader();
  if(!rows.length){doc.setFont("helvetica","normal");doc.setFontSize(10);doc.text("No hay cartera pendiente.",left,y+4);}
  rows.forEach((customer,index)=>{
    const name=doc.splitTextToSize(String(customer.full_name||"Cliente")+(customer.is_deleted?" (archivado)":""),65);
    const phone=doc.splitTextToSize(String(customer.phone||"—"),23);
    const address=doc.splitTextToSize(String(customer.address||"—"),38);
    const rowHeight=Math.max(9,name.length*4,phone.length*4,address.length*4);
    if(y+rowHeight+15>pageHeight-16){doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(120,130,145);doc.text("QUIMBAYOSPORT · Cartera pendiente",left,pageHeight-8);doc.addPage();header();tableHeader();}
    if(index%2===0){doc.setFillColor(249,250,252);doc.rect(left,y-3,right-left,rowHeight+2,"F");}
    doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(35,45,60);
    doc.text(name,left+2,y+2);doc.text(phone,86,y+2);doc.text(address,112,y+2);
    doc.setFont("helvetica","bold");doc.text(currency(customer.balance),right-2,y+2,{align:"right"});y+=rowHeight+2;
  });
  if(y+18>pageHeight-12){doc.addPage();header();}
  doc.setDrawColor(170,180,192);doc.line(left,y+2,right,y+2);
  doc.setFont("helvetica","bold");doc.setFontSize(10);doc.setTextColor(20,45,82);doc.text("TOTAL PENDIENTE: "+currency(total),right,y+10,{align:"right"});
  const pages=doc.getNumberOfPages();
  for(let page=1;page<=pages;page++){doc.setPage(page);doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(120,130,145);doc.text("Página "+page+" de "+pages,left,pageHeight-8);}
  doc.save("Cartera-pendiente-QUIMBAYOSPORT-"+new Date().toISOString().slice(0,10)+".pdf");
}
async function sharePaymentReceipt(payment,customer,sales,payments=[]){
  const customerSales=sales.filter(s=>s.customer_id===customer.id && new Date(s.sale_at)<=new Date(payment.paid_at));
  const customerPayments=payments
    .filter(p=>(p.customer_id||sales.find(s=>s.id===p.sale_id)?.customer_id)===customer.id && new Date(p.paid_at)<=new Date(payment.paid_at))
    .sort((a,b)=>new Date(a.paid_at)-new Date(b.paid_at));
  const paymentIndex=customerPayments.findIndex(p=>p.id===payment.id);
  const paymentsUpToThis=paymentIndex>=0?customerPayments.slice(0,paymentIndex+1):[payment];
  const totalSales=customerSales.reduce((sum,s)=>sum+Number(s.total_amount||0),0);
  const paidToDate=paymentsUpToThis.reduce((sum,p)=>sum+Number(p.amount||0),0);
  const balance=Math.max(0,totalSales-paidToDate);
  const customerName=customer.full_name||"Cliente";
  const dateText=new Date(payment.paid_at).toLocaleString("es-CO");
  const cancelled=balance===0;
  const doc=new jsPDF({unit:"mm",format:"a4"});
  const pageWidth=doc.internal.pageSize.getWidth();
  doc.setFillColor(20,45,82);
  doc.rect(0,0,pageWidth,42,"F");
  doc.setTextColor(255,255,255);
  doc.setFont("helvetica","bold");
  doc.setFontSize(21);
  doc.text("QUIMBAYOSPORT",18,19);
  doc.setFont("helvetica","normal");
  doc.setFontSize(10);
  doc.text("RECIBO INDIVIDUAL DE ABONO",18,29);
  doc.setTextColor(245,247,250);
  doc.setFont("helvetica","bold");
  doc.setFontSize(30);
  doc.text("QUIMBAYOSPORT",pageWidth/2,158,{align:"center",angle:-28});
  doc.setTextColor(35,45,60);
  doc.setFont("helvetica","normal");
  doc.setFontSize(11);
  doc.text("Fecha y hora: "+dateText,18,57);
  doc.setFont("helvetica","bold");
  doc.setFontSize(13);
  doc.text("DATOS DEL CLIENTE",18,72);
  doc.setDrawColor(220,225,232);
  doc.line(18,76,pageWidth-18,76);
  doc.setFont("helvetica","normal");
  doc.setFontSize(11);
  doc.text("Cliente: "+customerName,18,86);
  doc.text("Concepto: Abono a cuenta total del cliente",18,95);
  doc.text("Compras acumuladas: "+money(totalSales),18,104);
  doc.setFont("helvetica","bold");
  doc.setFontSize(13);
  doc.text("DETALLE DEL PAGO",18,122);
  doc.line(18,126,pageWidth-18,126);
  doc.setFont("helvetica","normal");
  doc.setFontSize(11);
  doc.text("Valor recibido en este abono",18,139);
  doc.setFont("helvetica","bold");
  doc.setFontSize(18);
  doc.setTextColor(20,100,70);
  doc.text(money(payment.amount),pageWidth-18,140,{align:"right"});
  doc.setTextColor(35,45,60);
  doc.setFont("helvetica","normal");
  doc.setFontSize(11);
  doc.text("Total abonado hasta este pago: "+money(paidToDate),18,155);
  doc.setFont("helvetica","bold");
  doc.setFontSize(13);
  doc.setTextColor(cancelled?20:35,cancelled?110:45,cancelled?70:60);
  doc.text("Saldo pendiente: "+money(balance),18,170);
  doc.setFontSize(12);
  doc.text(cancelled?"CUENTA CANCELADA":"SALDO PENDIENTE",18,181);
  doc.setTextColor(35,45,60);
  doc.setFont("helvetica","normal");
  doc.setFontSize(10);
  const noteLines=doc.splitTextToSize("Observaciones: "+(payment.notes||"—"),pageWidth-36);
  doc.text(noteLines,18,195);
  doc.setDrawColor(220,225,232);
  doc.line(18,260,pageWidth-18,260);
  doc.setFontSize(9);
  doc.setTextColor(110,120,135);
  doc.text("Gracias por tu pago.",pageWidth/2,269,{align:"center"});
  doc.text("Comprobante generado por QUIMBAYOSPORT",pageWidth/2,276,{align:"center"});
  const safeName=customerName.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-zA-Z0-9_-]/g,"_");
  const filename="Recibo-abono-"+safeName+"-"+new Date(payment.paid_at).toISOString().slice(0,10)+".pdf";
  const blob=doc.output("blob");
  const file=new File([blob],filename,{type:"application/pdf"});
  if(navigator.share && navigator.canShare && navigator.canShare({files:[file]})){
    try{
      await navigator.share({files:[file],title:"Recibo de abono QUIMBAYOSPORT",text:"Recibo de abono de "+customerName});
      return;
    }catch(error){
      if(error?.name==="AbortError") return;
    }
  }
  doc.save(filename);
  const whatsappText=encodeURIComponent("Te comparto el recibo PDF del abono de "+customerName+" por "+money(payment.amount)+". Adjunta el archivo PDF descargado a este chat.");
  window.open("https://wa.me/?text="+whatsappText,"_blank","noopener,noreferrer");
}

async function shareCustomerStatement(customer,sales,payments){
  const customerSales=sales.filter(s=>s.customer_id===customer.id).sort((a,b)=>new Date(a.sale_at)-new Date(b.sale_at));
  const saleIds=new Set(customerSales.map(s=>s.id));
  const customerPayments=payments.filter(p=>(p.customer_id||customerSales.find(s=>s.id===p.sale_id)?.customer_id)===customer.id).sort((a,b)=>new Date(a.paid_at)-new Date(b.paid_at));
  const totalSales=customerSales.reduce((sum,s)=>sum+Number(s.total_amount||0),0);
  const totalPaid=customerPayments.reduce((sum,p)=>sum+Number(p.amount||0),0);
  const remaining=Math.max(0,totalSales-totalPaid);
  const doc=new jsPDF({unit:"mm",format:"a4"});
  const pageWidth=doc.internal.pageSize.getWidth(), pageHeight=doc.internal.pageSize.getHeight();
  const left=16, right=pageWidth-16;
  let y=0;
  const header=()=>{
    doc.setFillColor(20,45,82);doc.rect(0,0,pageWidth,35,"F");
    doc.setTextColor(255,255,255);doc.setFont("helvetica","bold");doc.setFontSize(19);doc.text("QUIMBAYOSPORT",left,16);
    doc.setFont("helvetica","normal");doc.setFontSize(10);doc.text("ESTADO DE CUENTA DEL CLIENTE",left,25);
    doc.setTextColor(35,45,60);y=45;
  };
  const ensureSpace=(height=8)=>{if(y+height>pageHeight-18){doc.addPage();header();}};
  header();
  doc.setFont("helvetica","bold");doc.setFontSize(12);doc.text(String(customer.full_name||"Cliente"),left,y);y+=7;
  doc.setFont("helvetica","normal");doc.setFontSize(9);
  if(customer.phone) {doc.text("Teléfono: "+customer.phone,left,y);y+=5;}
  if(customer.address) {doc.text("Dirección: "+customer.address,left,y);y+=5;}
  doc.text("Generado: "+new Date().toLocaleString("es-CO"),left,y);y+=10;
  doc.setFillColor(241,245,249);doc.roundedRect(left,y,right-left,25,2,2,"F");
  doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(90,100,115);
  doc.text("TOTAL VENTAS",left+4,y+7);doc.text("TOTAL ABONADO",left+67,y+7);doc.text("SALDO RESTANTE",left+132,y+7);
  doc.setFont("helvetica","bold");doc.setFontSize(10);doc.setTextColor(20,45,82);
  doc.text(money(totalSales),left+4,y+17);doc.text(money(totalPaid),left+67,y+17);doc.text(money(remaining),left+132,y+17);y+=34;
  doc.setFont("helvetica","bold");doc.setFontSize(11);doc.setTextColor(35,45,60);doc.text("DETALLE DE VENTAS Y ABONOS",left,y);y+=7;
  customerSales.forEach(s=>{
    ensureSpace(18);
    const salePayments=customerPayments.filter(p=>p.sale_id===s.id);
    const paid=salePayments.reduce((sum,p)=>sum+Number(p.amount||0),0);
    const balance=Math.max(0,Number(s.total_amount||0)-paid);
    doc.setFont("helvetica","bold");doc.setFontSize(9);
    doc.text(new Date(s.sale_at).toLocaleDateString("es-CO")+" · "+String(s.description||"Venta"),left,y);y+=5;
    doc.setFont("helvetica","normal");doc.setFontSize(8);
    doc.text("Venta: "+money(s.total_amount)+"   Abonado: "+money(paid)+"   Saldo: "+money(balance),left+3,y);y+=5;
    salePayments.forEach(p=>{
      ensureSpace(7);
      doc.text("Abono · "+new Date(p.paid_at).toLocaleString("es-CO")+" · "+money(p.amount),left+7,y);y+=4.5;
    });
    y+=3;
  });
  ensureSpace(17);
  doc.setDrawColor(170,180,192);doc.line(left,y,right,y);y+=8;
  doc.setFont("helvetica","bold");doc.setFontSize(11);
  doc.text("TOTAL VENTAS: "+money(totalSales),left,y);y+=6;
  doc.text("TOTAL ABONADO: "+money(totalPaid),left,y);y+=7;
  doc.setTextColor(20,45,82);doc.setFontSize(13);doc.text("SALDO TOTAL RESTANTE: "+money(remaining),left,y);
  const safeName=String(customer.full_name||"Cliente").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-zA-Z0-9_-]/g,"_");
  const filename="Estado-de-cuenta-"+safeName+"-"+new Date().toISOString().slice(0,10)+".pdf";
  const blob=doc.output("blob"), file=new File([blob],filename,{type:"application/pdf"});
  if(navigator.share && navigator.canShare && navigator.canShare({files:[file]})){
    try {await navigator.share({files:[file],title:"Estado de cuenta QUIMBAYOSPORT",text:"Estado de cuenta de "+customer.full_name});return;}
    catch(error){if(error?.name==="AbortError")return;}
  }
  doc.save(filename);
  window.open("https://wa.me/?text="+encodeURIComponent("Te comparto el estado de cuenta actualizado de "+customer.full_name+". Incluye todas las ventas, abonos y el saldo restante. Adjunta el PDF descargado a este chat."),"_blank","noopener,noreferrer");
}

function shareReceipt(sale,customers,payments=[]){
  const r=receiptText(sale,customers,payments);
  const url=`https://wa.me/?text=${encodeURIComponent(r.text)}`;
  window.open(url,"_blank","noopener,noreferrer");
}