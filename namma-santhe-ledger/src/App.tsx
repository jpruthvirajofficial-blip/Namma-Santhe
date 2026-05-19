/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo, ReactNode, FormEvent } from 'react';
import { 
  Plus, 
  Search, 
  History, 
  Users, 
  Home, 
  ArrowUpRight, 
  ArrowDownLeft, 
  LogOut,
  ChevronRight,
  UserPlus,
  Send,
  Delete
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, loginWithGoogle, logout, db, handleFirestoreError, OperationType, testConnection } from './services/firebase';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  serverTimestamp, 
  runTransaction, 
  doc,
  orderBy,
  limit,
  increment
} from 'firebase/firestore';
import { cn, formatCurrency } from './lib/utils';
import { format } from 'date-fns';

// --- Types ---
interface Customer {
  id: string;
  name: string;
  phone: string;
  totalDue: number;
}

interface Transaction {
  id: string;
  customerId: string;
  amount: number;
  type: 'credit' | 'payment';
  timestamp: any;
  note?: string;
}

interface Expense {
  id: string;
  amount: number;
  category: string;
  timestamp: any;
  note?: string;
}

type View = 'dashboard' | 'add-transaction' | 'customers' | 'history' | 'add-customer' | 'add-expense';

// --- Components ---

export default function App() {
  const [user, setUser] = useState(auth.currentUser);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>('dashboard');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [activeCustomer, setActiveCustomer] = useState<Customer | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => {
      setUser(u);
      setLoading(false);
      if (u) testConnection();
    });
    return unsub;
  }, []);

  // Data Subscriptions
  useEffect(() => {
    if (!user) return;

    const customersQuery = query(
      collection(db, 'customers'),
      where('createdBy', '==', user.uid)
    );

    const unsubCustomers = onSnapshot(customersQuery, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer));
      setCustomers(data);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'customers'));

    const txQuery = query(
      collection(db, 'transactions'),
      where('vendorId', '==', user.uid)
    );

    const unsubTx = onSnapshot(txQuery, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
      setRecentTransactions(data);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'transactions'));

    const expenseQuery = query(
      collection(db, 'expenses'),
      where('vendorId', '==', user.uid)
    );

    const unsubExpenses = onSnapshot(expenseQuery, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Expense));
      setExpenses(data);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'expenses'));

    return () => {
      unsubCustomers();
      unsubTx();
      unsubExpenses();
    };
  }, [user]);

  const totalEarnings = useMemo(() => {
    return recentTransactions
      .filter(tx => tx.type === 'credit')
      .reduce((sum, tx) => sum + tx.amount, 0);
  }, [recentTransactions]);

  const totalOutstanding = useMemo(() => {
    return customers.reduce((sum, c) => sum + c.totalDue, 0);
  }, [customers]);

  const totalTodaySales = useMemo(() => {
    const today = new Date().setHours(0, 0, 0, 0);
    return recentTransactions
      .filter(tx => {
        if (tx.type !== 'credit') return false;
        if (!tx.timestamp) return true; // Assume new local transaction is from today
        return tx.timestamp.toDate().getTime() >= today;
      })
      .reduce((sum, tx) => sum + tx.amount, 0);
  }, [recentTransactions]);

  const totalTodayExpenses = useMemo(() => {
    const today = new Date().setHours(0, 0, 0, 0);
    return expenses
      .filter(ex => {
        if (!ex.timestamp) return true; // Assume new local expense is from today
        return ex.timestamp.toDate().getTime() >= today;
      })
      .reduce((sum, ex) => sum + ex.amount, 0);
  }, [expenses]);

  const totalTodayProfit = totalTodaySales - totalTodayExpenses;

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-primary">
        <div className="text-center">
          <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-white border-t-transparent mx-auto"></div>
          <h1 className="text-2xl font-bold text-white">Namma Santhe Ledger</h1>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView onLogin={loginWithGoogle} />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between bg-primary p-4 text-white shadow-md">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-xl">📔</div>
          <h1 className="text-lg font-bold">Namma Santhe</h1>
        </div>
        <button onClick={logout} className="rounded-full p-2 hover:bg-white/10">
          <LogOut size={20} />
        </button>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-x-hidden p-4 pb-24">
        <AnimatePresence mode="wait">
          {view === 'dashboard' && (
            <Dashboard 
              totalEarnings={totalEarnings}
              totalOutstanding={totalOutstanding}
              totalTodaySales={totalTodaySales}
              totalTodayExpenses={totalTodayExpenses}
              totalTodayProfit={totalTodayProfit}
              recentTransactions={recentTransactions}
              expenses={expenses}
              customers={customers}
              onAddTransaction={(c) => {
                setActiveCustomer(c);
                setView('add-transaction');
              }}
              onAddExpense={() => setView('add-expense')}
              onViewAllCustomers={() => setView('customers')}
              onViewHistory={() => setView('history')}
            />
          )}
          
          {view === 'add-transaction' && activeCustomer && (
            <AddTransaction 
              customer={activeCustomer} 
              onClose={() => {
                setView('dashboard');
                setActiveCustomer(null);
              }} 
            />
          )}

          {view === 'add-expense' && (
            <AddExpense 
              onClose={() => setView('dashboard')} 
            />
          )}

          {view === 'customers' && (
            <CustomerListView 
              customers={customers} 
              onAddCustomer={() => setView('add-customer')}
              onSelectCustomer={(c) => {
                setActiveCustomer(c);
                setView('add-transaction');
              }}
              onBack={() => setView('dashboard')}
            />
          )}

          {view === 'add-customer' && (
            <AddCustomer 
              onClose={() => setView('customers')} 
            />
          )}

          {view === 'history' && (
            <HistoryView 
              transactions={recentTransactions} 
              expenses={expenses}
              customers={customers}
              onBack={() => setView('dashboard')} 
            />
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 flex justify-around border-t bg-white p-2 shadow-2xl">
        <NavButton active={view === 'dashboard'} onClick={() => setView('dashboard')} icon={<Home />} label="Home" />
        <NavButton active={view === 'customers'} onClick={() => setView('customers')} icon={<Users />} label="Customers" />
        <NavButton active={view === 'history'} onClick={() => setView('history')} icon={<History />} label="Ledger" />
      </nav>
    </div>
  );
}

// --- View Components ---

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 p-2 transition-colors",
        active ? "text-primary" : "text-zinc-500"
      )}
    >
      <div className={cn("rounded-full p-1", active && "bg-primary/10")}>
        {icon}
      </div>
      <span className="text-xs font-medium">{label}</span>
    </button>
  );
}

function LoginView({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="relative flex h-screen flex-col items-center justify-center p-8 text-white">
      {/* Background Image */}
      <div 
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1500382017468-9049fed747ef?q=80&w=2070")' }}
      />
      {/* Dark Overlay for Readability */}
      <div className="absolute inset-0 z-0 bg-black/50 backdrop-blur-[2px]" />

      <motion.div 
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 text-center"
      >
        <div className="mb-6 flex h-32 w-32 items-center justify-center rounded-3xl bg-secondary text-7xl shadow-2xl mx-auto ring-4 ring-white/20">
          📔
        </div>
        <h1 className="mb-2 text-4xl font-black italic tracking-tighter shadow-black/50 drop-shadow-xl">NAMMA SANTHE</h1>
        <p className="mb-8 text-lg font-bold opacity-100 bg-primary/80 px-4 py-1 rounded-full inline-block">Digital Ledger for Farmers</p>
        
        <button 
          onClick={onLogin}
          className="flex w-full items-center justify-center gap-4 rounded-2xl bg-white py-5 text-xl font-black text-primary shadow-2xl transition-all active:scale-95 border-b-4 border-zinc-200"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" className="h-7 w-7" />
          Get Started
        </button>
        
        <p className="mt-12 text-sm font-bold bg-black/20 backdrop-blur-md px-4 py-2 rounded-xl">Made for the Indian Farmer community</p>
      </motion.div>
    </div>
  );
}

function Dashboard({ 
  totalEarnings,
  totalOutstanding, 
  totalTodaySales, 
  totalTodayExpenses,
  totalTodayProfit,
  recentTransactions, 
  expenses,
  customers,
  onAddTransaction,
  onAddExpense,
  onViewAllCustomers,
  onViewHistory
}: { 
  totalEarnings: number;
  totalOutstanding: number;
  totalTodaySales: number;
  totalTodayExpenses: number;
  totalTodayProfit: number;
  recentTransactions: Transaction[];
  expenses: Expense[];
  customers: Customer[];
  onAddTransaction: (c: Customer) => void;
  onAddExpense: () => void;
  onViewAllCustomers: () => void;
  onViewHistory: () => void;
}) {
  const [search, setSearch] = useState('');
  
  const allRecentActivity = useMemo(() => {
    const combined = [
      ...recentTransactions.map(t => ({ ...t, activityType: 'transaction' as const })),
      ...expenses.map(e => ({ ...e, activityType: 'expense' as const }))
    ];
    return combined.sort((a, b) => {
      const timeA = a.timestamp?.toDate()?.getTime() || Date.now();
      const timeB = b.timestamp?.toDate()?.getTime() || Date.now();
      return timeB - timeA;
    }).slice(0, 5);
  }, [recentTransactions, expenses]);

  const filteredCustomers = useMemo(() => {
    const term = search.toLowerCase();
    if (!term) return [];
    return customers.filter(c => 
      c.name.toLowerCase().includes(term) || 
      c.phone.includes(term)
    ).slice(0, 5);
  }, [search, customers]);

  return (
    <motion.div 
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -20, opacity: 0 }}
      className="space-y-6"
    >
      {/* Primary Earnings Card */}
      <div className="relative overflow-hidden rounded-3xl bg-zinc-900 p-6 text-white shadow-xl min-h-[160px] flex flex-col justify-end">
        {/* Thematic Background for Card */}
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center brightness-[0.4] grayscale-[0.3]"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?q=80&w=2071")' }}
        />
        
        <div className="relative z-10">
          <p className="text-sm font-bold opacity-80 mb-1 uppercase tracking-widest">Total Earnings</p>
          <h2 className="text-5xl font-black tracking-tight text-secondary">{formatCurrency(totalEarnings)}</h2>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex items-center gap-2 text-xs font-black text-white/60 uppercase tracking-widest">
              <Users size={14} strokeWidth={3} />
              <span>{customers.length} Customers</span>
            </div>
            <div className="h-1 w-1 rounded-full bg-white/20" />
            <div className="flex items-center gap-2 text-xs font-black text-red-400 uppercase tracking-widest">
              <span>{formatCurrency(totalOutstanding)} Dues</span>
            </div>
          </div>
        </div>
      </div>

      {/* Daily Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm border border-zinc-100">
          <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-400 mb-1">Today's Sales</p>
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-black text-accent">{formatCurrency(totalTodaySales)}</h3>
            <ArrowUpRight className="text-accent/40" size={20} />
          </div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm border border-zinc-100">
          <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-400 mb-1">Today's Expenses</p>
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-black text-red-500">{formatCurrency(totalTodayExpenses)}</h3>
            <ArrowDownLeft className="text-red-500/40" size={20} />
          </div>
        </div>
      </div>

      {/* Profit Card */}
      <div className="rounded-2xl bg-zinc-900 p-4 text-white shadow-lg flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider font-bold text-white/50 mb-1">Today's Est. Profit</p>
          <h3 className={cn(
            "text-2xl font-black",
            totalTodayProfit >= 0 ? "text-secondary" : "text-red-400"
          )}>
            {formatCurrency(totalTodayProfit)}
          </h3>
        </div>
        <div className="h-12 w-12 rounded-full bg-white/10 flex items-center justify-center text-secondary text-2xl">
          ₹
        </div>
      </div>

      {/* Quick Search */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
          <input 
            type="text" 
            placeholder="Search Name or Phone..." 
            className="w-full rounded-2xl border-none bg-white py-5 pl-12 pr-4 text-lg shadow-sm focus:ring-4 focus:ring-primary/10 placeholder:text-zinc-300"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {search && (
          <div className="rounded-2xl bg-white p-2 shadow-2xl overflow-hidden border border-zinc-100">
            {filteredCustomers.length > 0 ? (
              filteredCustomers.map(c => (
                <button 
                  key={c.id}
                  onClick={() => onAddTransaction(c)}
                  className="flex w-full items-center justify-between p-4 active:bg-zinc-50 border-b border-zinc-50 last:border-0"
                >
                  <div className="text-left">
                    <p className="font-black text-zinc-800">{c.name}</p>
                    <p className="text-xs text-zinc-400 font-medium">{c.phone}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-primary">{formatCurrency(c.totalDue)}</span>
                    <ChevronRight size={20} className="text-zinc-300" />
                  </div>
                </button>
              ))
            ) : (
              <p className="p-6 text-center text-sm text-zinc-400 font-medium italic">No customer found</p>
            )}
          </div>
        )}
      </div>

      {/* Main Actions */}
      <div className="grid grid-cols-2 gap-3">
        <button 
          onClick={onViewAllCustomers}
          className="flex flex-col items-center gap-2 rounded-2xl bg-secondary/10 p-4 text-primary active:scale-95 transition-transform border border-secondary/20"
        >
          <Users size={24} strokeWidth={2.5} />
          <span className="text-xs font-black uppercase tracking-wider">All Customers</span>
        </button>
        <button 
          onClick={onAddExpense}
          className="flex flex-col items-center gap-2 rounded-2xl bg-red-50 p-4 text-red-600 active:scale-95 transition-transform border border-red-100"
        >
          <ArrowDownLeft size={24} strokeWidth={2.5} />
          <span className="text-xs font-black uppercase tracking-wider">Add Expense</span>
        </button>
      </div>

      {/* Recent Activity */}
      <div className="space-y-3 pb-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest">Recent Activity</h3>
          <button onClick={onViewHistory} className="text-xs font-bold text-primary px-3 py-1 bg-primary/5 rounded-full">History</button>
        </div>
        
        <div className="rounded-3xl bg-white p-2 shadow-sm border border-zinc-100">
          {allRecentActivity.length > 0 ? (
            allRecentActivity.map(item => {
              if (item.activityType === 'transaction') {
                const customer = customers.find(c => c.id === item.customerId);
                return (
                  <div key={item.id} className="flex items-center justify-between p-4 border-b border-zinc-50 last:border-0">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "rounded-xl p-3 shadow-sm",
                        item.type === 'credit' ? "bg-red-50 text-red-600" : "bg-green-50 text-green-600"
                      )}>
                        {item.type === 'credit' ? <ArrowUpRight size={20} strokeWidth={3} /> : <ArrowDownLeft size={20} strokeWidth={3} />}
                      </div>
                      <div>
                        <p className="font-extrabold text-zinc-800">{customer?.name || 'Someone'}</p>
                        <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">{item.type} • {item.timestamp ? format(item.timestamp.toDate(), 'hh:mm a') : '...'}</p>
                      </div>
                    </div>
                    <p className={cn(
                      "text-xl font-black",
                      item.type === 'credit' ? "text-red-600" : "text-green-600"
                    )}>
                      {item.type === 'credit' ? '+' : '-'}{item.amount}
                    </p>
                  </div>
                );
              } else {
                return (
                  <div key={item.id} className="flex items-center justify-between p-4 border-b border-zinc-50 last:border-0 text-zinc-400">
                    <div className="flex items-center gap-4">
                      <div className="rounded-xl p-3 shadow-sm bg-zinc-100 text-zinc-500">
                        <ArrowDownLeft size={20} strokeWidth={3} />
                      </div>
                      <div>
                        <p className="font-extrabold text-zinc-600">{item.category} Expense</p>
                        <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Expense • {item.timestamp ? format(item.timestamp.toDate(), 'hh:mm a') : '...'}</p>
                      </div>
                    </div>
                    <p className="text-xl font-black text-zinc-500">
                      -{item.amount}
                    </p>
                  </div>
                );
              }
            })
          ) : (
            <p className="p-12 text-center text-sm font-medium text-zinc-300 italic">No activity recorded today</p>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function AddTransaction({ customer, onClose }: { customer: Customer, onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'credit' | 'payment'>('credit');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleNumpad = (val: string) => {
    if (success) return;
    if (val === 'back') {
      setAmount(amount.slice(0, -1));
    } else {
      if (amount.length < 6) setAmount(amount + val);
    }
  };

  const handleSubmit = async () => {
    const numAmount = parseInt(amount);
    if (!numAmount || isNaN(numAmount)) return;

    setLoading(true);
    try {
      await runTransaction(db, async (trans) => {
        const customerRef = doc(db, 'customers', customer.id);
        const customerSnap = await trans.get(customerRef);
        
        if (!customerSnap.exists()) throw new Error("Customer not found");

        const txRef = doc(collection(db, 'transactions'));
        const txData = {
          customerId: customer.id,
          amount: numAmount,
          type: type,
          timestamp: serverTimestamp(),
          vendorId: auth.currentUser!.uid,
          note: ''
        };

        trans.set(txRef, txData);
        trans.update(customerRef, {
          totalDue: increment(type === 'credit' ? numAmount : -numAmount)
        });
      });
      setSuccess(true);
      setTimeout(onClose, 800);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'transactions');
    } finally {
      setLoading(false);
    }
  };

  const sendWhatsApp = () => {
    const message = encodeURIComponent(`Namaskara ${customer.name}, your pending Udari amount is ₹${customer.totalDue}. Please pay when possible. Dhanyavadagalu!`);
    window.open(`https://wa.me/${customer.phone}?text=${message}`, '_blank');
  };

  return (
    <motion.div 
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      className="fixed inset-0 z-20 flex flex-col bg-background"
    >
      <header className="relative flex items-center justify-between bg-primary p-4 text-white overflow-hidden">
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center brightness-[0.5]"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1523348837708-15d4a09cfac2?q=80&w=2070")' }}
        />
        <div className="relative z-10 flex w-full items-center justify-between">
          <button onClick={onClose} className="rounded-lg bg-white/20 p-2"><ChevronRight className="rotate-180" /></button>
          <h2 className="text-xl font-black">{customer.name}</h2>
          <div className="w-10" />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        <div className="text-center">
          <p className="text-sm font-medium text-zinc-500">Current Balance: <span className="font-bold text-primary">{formatCurrency(customer.totalDue)}</span></p>
          <div className="my-8 flex items-center justify-center gap-2">
            <span className="text-3xl font-black text-zinc-400">₹</span>
            <div className="min-w-[100px] border-b-4 border-primary pb-2 text-6xl font-black text-primary">
              {amount || '0'}
            </div>
          </div>
        </div>

        {/* Type Toggle */}
        <div className="flex gap-2 rounded-2xl bg-zinc-100 p-1">
          <button 
            onClick={() => setType('credit')}
            className={cn(
              "flex-1 rounded-xl py-3 text-sm font-bold transition-all",
              type === 'credit' ? "bg-primary text-white shadow-lg" : "text-zinc-500"
            )}
          >
            Credit (Udari)
          </button>
          <button 
            onClick={() => setType('payment')}
            className={cn(
              "flex-1 rounded-xl py-3 text-sm font-bold transition-all",
              type === 'payment' ? "bg-green-600 text-white shadow-lg" : "text-zinc-500"
            )}
          >
            Payment Received
          </button>
        </div>

        {/* Numpad */}
        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map(n => (
            <button key={n} onClick={() => handleNumpad(n)} className="numpad-btn">{n}</button>
          ))}
          <button onClick={() => handleNumpad('back')} className="numpad-btn text-primary">
            <Delete />
          </button>
        </div>

        <button 
          onClick={handleSubmit}
          disabled={!amount || loading || success}
          className={cn(
            "primary-btn mt-4",
            type === 'payment' && "bg-green-600",
            (!amount || loading || success) && "opacity-50",
            success && "bg-green-500 scale-[0.98]"
          )}
        >
          {success ? '✓ Saved!' : loading ? 'Processing...' : (type === 'credit' ? 'Add Udari' : 'Add Payment')}
        </button>

        {customer.totalDue > 0 && (
          <button 
            onClick={sendWhatsApp}
            className="flex w-full items-center justify-center gap-3 rounded-xl border-2 border-green-600 py-3 font-bold text-green-600 active:bg-green-50"
          >
            <Send size={18} />
            Send WhatsApp Reminder
          </button>
        )}
      </div>
    </motion.div>
  );
}

function CustomerListView({ 
  customers, 
  onAddCustomer, 
  onSelectCustomer,
  onBack 
}: { 
  customers: Customer[], 
  onAddCustomer: () => void, 
  onSelectCustomer: (c: Customer) => void,
  onBack: () => void
}) {
  return (
    <motion.div 
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -20, opacity: 0 }}
      className="space-y-6"
    >
      <div className="relative h-32 w-full overflow-hidden rounded-3xl shadow-lg flex items-end p-4 mb-4">
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center brightness-[0.5]"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1506485338023-6ce5f36692df?q=80&w=2070")' }}
        />
        <div className="relative z-10 flex w-full items-center justify-between">
          <h2 className="text-2xl font-black text-white italic">Customers</h2>
          <button 
            onClick={onAddCustomer}
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary shadow-xl ring-4 ring-white/20 active:scale-90"
          >
            <UserPlus size={24} strokeWidth={3} />
          </button>
        </div>
      </div>

      <div className="space-y-3 px-1">
        {customers.map(c => (
          <button 
            key={c.id}
            onClick={() => onSelectCustomer(c)}
            className="flex w-full items-center justify-between rounded-2xl bg-white p-4 shadow-sm active:bg-zinc-50"
          >
            <div className="flex items-center gap-4 text-left">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary/20 text-xl font-bold text-primary">
                {c.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-bold">{c.name}</p>
                <p className="text-xs text-zinc-500">{c.phone}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-lg font-black text-primary">{formatCurrency(c.totalDue)}</p>
              <p className="text-[10px] text-zinc-400">Total Outstanding</p>
            </div>
          </button>
        ))}
        {customers.length === 0 && (
          <div className="py-20 text-center">
            <div className="mb-4 text-6xl opacity-20">👤</div>
            <p className="text-zinc-400 font-medium">No customers yet</p>
            <button onClick={onAddCustomer} className="mt-4 text-primary font-bold">Add first customer</button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function AddCustomer({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\s+/g, '');
    if (!name || cleanPhone.length < 10) return;

    setLoading(true);
    try {
      await addDoc(collection(db, 'customers'), {
        name,
        phone: cleanPhone,
        totalDue: 0,
        createdBy: auth.currentUser!.uid,
        createdAt: serverTimestamp()
      });
      setSuccess(true);
      setTimeout(onClose, 800);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'customers');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -20, opacity: 0 }}
      className="space-y-6"
    >
      <div className="relative h-28 w-full overflow-hidden rounded-3xl shadow-lg flex items-center p-4">
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center brightness-[0.4]"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?q=80&w=2013")' }}
        />
        <div className="relative z-10 flex items-center gap-4">
          <button onClick={onClose} className="rounded-xl bg-white/20 p-2 text-white"><ChevronRight className="rotate-180" /></button>
          <h2 className="text-2xl font-black text-white italic">New Customer</h2>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 px-1">
        <div>
          <label className="mb-2 block text-sm font-bold text-zinc-600">Customer Name</label>
          <input 
            type="text" 
            placeholder="Enter full name"
            className="w-full rounded-xl border-none bg-white p-4 shadow-sm focus:ring-2 focus:ring-primary"
            value={name}
            onChange={e => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-bold text-zinc-600">Phone Number</label>
          <input 
            type="tel" 
            placeholder="e.g. +91 9999999999"
            className="w-full rounded-xl border-none bg-white p-4 shadow-sm focus:ring-2 focus:ring-primary"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            required
          />
        </div>

        <button 
          type="submit" 
          disabled={loading || success}
          className={cn(
            "primary-btn mt-6", 
            (loading || success) && "opacity-50",
            success && "bg-green-500"
          )}
        >
          {success ? '✓ Added!' : loading ? 'Adding...' : 'Add Customer'}
        </button>
      </form>
    </motion.div>
  );
}

function HistoryView({ 
  transactions, 
  expenses,
  customers, 
  onBack 
}: { 
  transactions: Transaction[], 
  expenses: Expense[],
  customers: Customer[], 
  onBack: () => void 
}) {
  const allActivity = useMemo(() => {
    const combined = [
      ...transactions.map(t => ({ ...t, activityType: 'transaction' as const })),
      ...expenses.map(e => ({ ...e, activityType: 'expense' as const }))
    ];
    return combined.sort((a, b) => {
      const timeA = a.timestamp?.toDate()?.getTime() || Date.now();
      const timeB = b.timestamp?.toDate()?.getTime() || Date.now();
      return timeB - timeA;
    });
  }, [transactions, expenses]);

  return (
    <motion.div 
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -20, opacity: 0 }}
      className="space-y-6"
    >
      <div className="relative h-32 w-full overflow-hidden rounded-3xl shadow-lg flex items-end p-4 mb-2">
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center brightness-[0.4]"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1560493676-04071c5f467b?q=80&w=2068")' }}
        />
        <h2 className="relative z-10 text-2xl font-black text-white italic">Ledger History</h2>
      </div>

      <div className="space-y-3 px-1 pb-20">
        {allActivity.map(item => {
          if (item.activityType === 'transaction') {
            const customer = customers.find(c => c.id === item.customerId);
            return (
              <div key={item.id} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm border border-zinc-100">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "rounded-xl p-3 shadow-sm",
                    item.type === 'credit' ? "bg-red-50 text-red-600" : "bg-green-50 text-green-600"
                  )}>
                    {item.type === 'credit' ? <ArrowUpRight size={20} strokeWidth={3} /> : <ArrowDownLeft size={20} strokeWidth={3} />}
                  </div>
                  <div>
                    <p className="font-extrabold text-zinc-800">{customer?.name || 'Customer'}</p>
                    <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                      {item.type} • {item.timestamp ? format(item.timestamp.toDate(), 'PPP • p') : 'Processing...'}
                    </p>
                  </div>
                </div>
                <p className={cn(
                  "text-xl font-black",
                  item.type === 'credit' ? "text-red-600" : "text-green-600"
                )}>
                  {item.type === 'credit' ? '+' : '-'}{item.amount}
                </p>
              </div>
            );
          } else {
            return (
              <div key={item.id} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm border border-zinc-100">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl p-3 shadow-sm bg-zinc-100 text-zinc-600">
                    <ArrowDownLeft size={20} strokeWidth={3} />
                  </div>
                  <div>
                    <p className="font-extrabold text-zinc-800">{item.category} Expense</p>
                    <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                      Expense • {item.timestamp ? format(item.timestamp.toDate(), 'PPP • p') : 'Processing...'}
                    </p>
                  </div>
                </div>
                <p className="text-xl font-black text-zinc-900">
                  -{item.amount}
                </p>
              </div>
            );
          }
        })}
        {allActivity.length === 0 && (
          <div className="py-20 text-center text-zinc-300 italic">
            <p className="text-sm font-medium">No activity recorded yet</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function AddExpense({ onClose }: { onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Stock');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const categories = ['Stock', 'Transport', 'Rent', 'Food', 'Others'];

  const handleNumpad = (val: string) => {
    if (success) return;
    if (val === 'back') {
      setAmount(amount.slice(0, -1));
    } else {
      if (amount.length < 6) setAmount(amount + val);
    }
  };

  const handleSubmit = async () => {
    const numAmount = parseInt(amount);
    if (!numAmount || isNaN(numAmount)) return;

    setLoading(true);
    try {
      await addDoc(collection(db, 'expenses'), {
        amount: numAmount,
        category,
        timestamp: serverTimestamp(),
        vendorId: auth.currentUser!.uid,
        note: ''
      });
      setSuccess(true);
      setTimeout(onClose, 800);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'expenses');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      className="fixed inset-0 z-20 flex flex-col bg-background"
    >
      <header className="relative flex items-center justify-between bg-zinc-900 p-4 text-white overflow-hidden">
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center brightness-[0.4]"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1464226184884-fa280b87c399?q=80&w=2070")' }}
        />
        <div className="relative z-10 flex w-full items-center justify-between">
          <button onClick={onClose} className="rounded-lg bg-white/10 p-2"><ChevronRight className="rotate-180" /></button>
          <h2 className="text-xl font-black italic">Record Expense</h2>
          <div className="w-10" />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        <p className="text-center text-sm font-bold text-zinc-400 mt-4">HOW MUCH DID YOU SPEND?</p>
        
        <div className="my-8 flex items-center justify-center gap-2">
          <span className="text-3xl font-black text-zinc-300">₹</span>
          <div className="min-w-[100px] border-b-4 border-red-500 pb-2 text-6xl font-black text-red-600">
            {amount || '0'}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map(cat => (
            <button 
              key={cat}
              onClick={() => setCategory(cat)}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-black uppercase tracking-widest border transition-all",
                category === cat ? "bg-red-600 border-red-600 text-white shadow-lg" : "bg-white border-zinc-200 text-zinc-400"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3 pt-4">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map(n => (
            <button key={n} onClick={() => handleNumpad(n)} className="numpad-btn">{n}</button>
          ))}
          <button onClick={() => handleNumpad('back')} className="numpad-btn text-red-600">
            <Delete />
          </button>
        </div>

        <button 
          onClick={handleSubmit} 
          disabled={!amount || loading || success}
          className={cn(
            "flex w-full items-center justify-center rounded-2xl bg-zinc-900 py-5 text-lg font-black text-white shadow-xl active:scale-95 transition-transform mt-4",
            (!amount || loading || success) && "opacity-50",
            success && "bg-green-500 scale-[0.98]"
          )}
        >
          {success ? '✓ Saved!' : loading ? 'Saving...' : 'Add Expense'}
        </button>
      </div>
    </motion.div>
  );
}
