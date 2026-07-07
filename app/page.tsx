"use client";
import { useState, useRef, useEffect } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { Plus, Trash2, FileText, Upload, Euro, RefreshCw, LayoutDashboard, CheckCircle2, Clock, BarChart3, Download, Save, Users } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// UPDATE: Das Archiv speichert jetzt alle Details der Rechnung, inklusive optionaler ID für Animationen
interface ArchivedInvoice {
  id: string;
  number: string;
  date: string;
  recipientName: string; // Kurzform für die Tabelle
  fullRecipient: string; // Komplette Adresse für das PDF
  sender: string;
  items: { id?: string; desc: string; hours: number; rate: number }[];
  taxRate: number;
  paymentTerms: number;
  customPaymentText: string;
  bankDetails: string;
  amount: number;
  status: "Offen" | "Bezahlt";
}

// Interface für das Adressbuch
interface Customer {
  id: string;
  name: string;
  address: string;
}

export default function InvoiceGenerator() {
  const [view, setView] = useState<"create" | "dashboard">("create");

  const [sender, setSender] = useState("Dein Name\nDeine Adresse\n10115 Berlin");
  const [recipient, setRecipient] = useState("Kunde GmbH\nKundenstraße 1\n54321 Kundenstadt");
  const [invoiceNumber, setInvoiceNumber] = useState("RE-2026-0001");
  const [invoiceDate, setInvoiceDate] = useState("2026-07-07");
  const [bankDetails, setBankDetails] = useState("Bank: Berliner Sparkasse\nIBAN: DE12 3456 7890 1234 5678 90\nSteuernummer: 14/234/56789");
  
  const [paymentTerms, setPaymentTerms] = useState<number>(14);
  const [taxRate, setTaxRate] = useState<number>(19);
  
  // Initialer Zustand mit ID für flüssige Listen-Animationen
  const [items, setItems] = useState([{ id: "init-1", desc: "Projektarbeit", hours: 1, rate: 80 }]);
  const [logo, setLogo] = useState<{ url: string; type: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [customPaymentText, setCustomPaymentText] = useState<string>("");
  const [isEdited, setIsEdited] = useState<boolean>(false);

  const [history, setHistory] = useState<ArchivedInvoice[]>([]);
  
  // State für das Kunden-Adressbuch
  const [customers, setCustomers] = useState<Customer[]>([]);

  useEffect(() => {
    const savedSender = localStorage.getItem("invoice_sender");
    const savedBank = localStorage.getItem("invoice_bank");
    const savedLogo = localStorage.getItem("invoice_logo");
    const savedHistory = localStorage.getItem("invoice_history");
    const savedCustomers = localStorage.getItem("invoice_customers");

    if (savedSender) setSender(savedSender);
    if (savedBank) setBankDetails(savedBank);
    if (savedLogo) setLogo(JSON.parse(savedLogo));
    if (savedHistory) setHistory(JSON.parse(savedHistory));
    if (savedCustomers) setCustomers(JSON.parse(savedCustomers));
  }, []);

  useEffect(() => { localStorage.setItem("invoice_sender", sender); }, [sender]);
  useEffect(() => { localStorage.setItem("invoice_bank", bankDetails); }, [bankDetails]);
  useEffect(() => { if (logo) localStorage.setItem("invoice_logo", JSON.stringify(logo)); }, [logo]);
  useEffect(() => { localStorage.setItem("invoice_history", JSON.stringify(history)); }, [history]);
  useEffect(() => { localStorage.setItem("invoice_customers", JSON.stringify(customers)); }, [customers]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const fileType = (file.type === 'image/jpeg' || file.type === 'image/jpg') ? 'JPEG' : 'PNG';
      const reader = new FileReader();
      reader.onloadend = () => { setLogo({ url: reader.result as string, type: fileType }); };
      reader.readAsDataURL(file);
    }
  };

  const calculateNet = (currentItems = items) => currentItems.reduce((sum, item) => sum + (item.hours * item.rate), 0);
  const calculateTax = (net: number, rate = taxRate) => net * (rate / 100);

  const getDueDateString = (dateStr = invoiceDate, terms = paymentTerms) => {
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return "";
      date.setDate(date.getDate() + terms);
      return date.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch (e) { return ""; }
  };

  const generateDefaultPaymentText = () => {
    const net = calculateNet();
    const gross = net + calculateTax(net);
    return `Bitte überweisen Sie den Gesamtbetrag von ${gross.toFixed(2)} € innerhalb von ${paymentTerms} Tagen (fällig bis zum ${getDueDateString()}) ohne Abzug auf das unten angegebene Bankkonto.`;
  };

  useEffect(() => {
    if (!isEdited) setCustomPaymentText(generateDefaultPaymentText());
  }, [items, paymentTerms, invoiceDate, taxRate, isEdited]);

  // Funktionen für das Adressbuch
  const saveCustomerToAddressBook = () => {
    if (!recipient.trim()) return;
    const customerName = recipient.split("\n")[0].trim();
    
    if (customers.some(c => c.address === recipient)) {
      alert("Dieser Kunde ist bereits im Adressbuch gespeichert!");
      return;
    }

    const newCustomer: Customer = {
      id: Date.now().toString(),
      name: customerName,
      address: recipient
    };
    setCustomers([...customers, newCustomer]);
  };

  const handleCustomerSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value;
    if (!selectedId) return;
    const selectedCustomer = customers.find(c => c.id === selectedId);
    if (selectedCustomer) {
      setRecipient(selectedCustomer.address);
    }
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    if (logo) doc.addImage(logo.url, logo.type, 150, 15, 40, 20);
    
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text("RECHNUNG", 20, 25);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Rechnungsnr: ${invoiceNumber}`, 150, 45);
    doc.text(`Datum: ${invoiceDate}`, 150, 51);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Absender:", 20, 45);
    doc.setFont("helvetica", "normal");
    doc.text(sender, 20, 51);
    
    doc.setFont("helvetica", "bold");
    doc.text("Empfänger:", 20, 80);
    doc.setFont("helvetica", "normal");
    doc.text(recipient, 20, 86);

    const tableData = items.map(item => [item.desc, item.hours, `${item.rate},00 €`, `${item.hours * item.rate},00 €`]);
    const netTotal = calculateNet();
    const taxTotal = calculateTax(netTotal);
    const grossTotal = netTotal + taxTotal;

    autoTable(doc, { 
      startY: 120, 
      head: [['Leistung', 'Std.', 'Satz', 'Gesamt']], 
      body: tableData,
      foot: [
        ['Zwischensumme (Netto)', '', '', `${netTotal.toFixed(2)} €`],
        [`zzgl. Umsatzsteuer (${taxRate}%)`, '', '', `${taxTotal.toFixed(2)} €`],
        ['Gesamtbetrag (Brutto)', '', '', `${grossTotal.toFixed(2)} €`]
      ],
      theme: 'striped',
      headStyles: { fillColor: [16, 185, 129], fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 10 },
      margin: { left: 20, right: 20 }
    });

    const finalY = (doc as any).lastAutoTable.finalY || 180;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(30, 41, 59);
    const splitPaymentText = doc.splitTextToSize(customPaymentText, 170);
    doc.text(splitPaymentText, 20, finalY + 15);

    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(bankDetails, 20, 260);

    const newArchiveEntry: ArchivedInvoice = {
      id: Date.now().toString(),
      number: invoiceNumber,
      date: invoiceDate,
      recipientName: recipient.split("\n")[0],
      fullRecipient: recipient,
      sender: sender,
      items: [...items],
      taxRate: taxRate,
      paymentTerms: paymentTerms,
      customPaymentText: customPaymentText,
      bankDetails: bankDetails,
      amount: grossTotal,
      status: "Offen"
    };
    
    setHistory(prev => {
      const filtered = prev.filter(inv => inv.number !== invoiceNumber);
      return [newArchiveEntry, ...filtered];
    });

    doc.save(`rechnung_${invoiceNumber}.pdf`);
  };

  const reDownloadPDF = (inv: ArchivedInvoice) => {
    const doc = new jsPDF();
    if (logo) doc.addImage(logo.url, logo.type, 150, 15, 40, 20); 
    
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text("RECHNUNG", 20, 25);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Rechnungsnr: ${inv.number}`, 150, 45);
    doc.text(`Datum: ${inv.date}`, 150, 51);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Absender:", 20, 45);
    doc.setFont("helvetica", "normal");
    doc.text(inv.sender, 20, 51);
    
    doc.setFont("helvetica", "bold");
    doc.text("Empfänger:", 20, 80);
    doc.setFont("helvetica", "normal");
    doc.text(inv.fullRecipient, 20, 86);

    const safeItems = inv.items || [];
    const tableData = safeItems.map(item => [item.desc, item.hours, `${item.rate},00 €`, `${item.hours * item.rate},00 €`]);
    
    const netTotal = calculateNet(safeItems);
    const taxTotal = calculateTax(netTotal, inv.taxRate || 19);
    const grossTotal = netTotal + taxTotal;

    autoTable(doc, { 
      startY: 120, 
      head: [['Leistung', 'Std.', 'Satz', 'Gesamt']], 
      body: tableData,
      foot: [
        ['Zwischensumme (Netto)', '', '', `${netTotal.toFixed(2)} €`],
        [`zzgl. Umsatzsteuer (${inv.taxRate || 19}%)`, '', '', `${taxTotal.toFixed(2)} €`],
        ['Gesamtbetrag (Brutto)', '', '', `${grossTotal.toFixed(2)} €`]
      ],
      theme: 'striped',
      headStyles: { fillColor: [16, 185, 129], fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 10 },
      margin: { left: 20, right: 20 }
    });

    const finalY = (doc as any).lastAutoTable.finalY || 180;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(30, 41, 59);
    
    const paymentTextToUse = inv.customPaymentText || `Bitte überweisen Sie den Gesamtbetrag von ${grossTotal.toFixed(2)} € innerhalb von ${inv.paymentTerms || 14} Tagen (fällig bis zum ${getDueDateString(inv.date, inv.paymentTerms || 14)}) ohne Abzug auf das unten angegebene Bankkonto.`;
    
    const splitPaymentText = doc.splitTextToSize(paymentTextToUse, 170);
    doc.text(splitPaymentText, 20, finalY + 15);

    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(inv.bankDetails || bankDetails, 20, 260);

    doc.save(`rechnung_kopie_${inv.number}.pdf`);
  };

  const toggleStatus = (id: string) => {
    setHistory(prev => prev.map(inv => inv.id === id ? { ...inv, status: inv.status === "Offen" ? "Bezahlt" : "Offen" } : inv));
  };

  const deleteFromHistory = (id: string) => {
    if(confirm("Möchtest du diese Rechnung wirklich löschen?")) {
      setHistory(prev => prev.filter(inv => inv.id !== id));
    }
  };

  const totalRevenue = history.reduce((sum, inv) => sum + inv.amount, 0);
  const paidRevenue = history.filter(inv => inv.status === "Bezahlt").reduce((sum, inv) => sum + inv.amount, 0);
  const pendingRevenue = history.filter(inv => inv.status === "Offen").reduce((sum, inv) => sum + inv.amount, 0);

  const inputStyle = "p-3 border border-slate-200 rounded-lg text-slate-900 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all shadow-sm";
  const netAmount = calculateNet();
  const taxAmount = calculateTax(netAmount);
  const grossAmount = netAmount + taxAmount;

  const pageVariants = {
    initial: { opacity: 0, y: 15 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" } },
    exit: { opacity: 0, y: -15, transition: { duration: 0.15 } }
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.35, ease: "easeOut" } })
  };

  return (
    <main className="p-8 max-w-5xl mx-auto bg-slate-50 min-h-screen overflow-x-hidden">
      <div className="flex justify-between items-center mb-8 border-b border-slate-200 pb-4">
        <h1 className="text-4xl font-extrabold flex items-center gap-3 text-slate-900 tracking-tight">
          <motion.div whileHover={{ rotate: 8, scale: 1.05 }} className="p-3 bg-emerald-100 rounded-xl cursor-default">
            <FileText className="text-emerald-600" size={32} />
          </motion.div>
          Invoice Maker <span className="text-emerald-600">Pro</span>
        </h1>
        
        <div className="flex gap-2 bg-slate-200 p-1.5 rounded-xl">
          <button 
            onClick={() => setView("create")} 
            className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${view === "create" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
          >
            <Plus size={16}/> Rechnungs-Editor
          </button>
          <button 
            onClick={() => setView("dashboard")} 
            className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${view === "dashboard" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
          >
            <LayoutDashboard size={16}/> Dashboard ({history.length})
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {view === "create" && (
          <motion.div key="create" variants={pageVariants} initial="initial" animate="animate" exit="exit" className="bg-white p-8 rounded-3xl shadow-lg border border-slate-100">
            {/* Logo */}
            <div className="mb-8 p-6 bg-slate-50 rounded-2xl border border-slate-100">
              <button onClick={() => fileInputRef.current?.click()} className="flex flex-col items-center gap-3 border-2 border-dashed border-slate-300 p-6 rounded-xl w-full justify-center text-slate-600 hover:bg-white hover:border-emerald-400 hover:text-emerald-600 transition-all group">
                <Upload size={28} className="text-slate-400 group-hover:text-emerald-500 transition-colors"/> 
                <span className="font-medium text-lg">{logo ? "Logo erfolgreich geladen! (Klicken zum Ändern)" : "Firmen-Logo hochladen (JPG/PNG)"}</span>
              </button>
              <input type="file" ref={fileInputRef} onChange={handleLogoUpload} className="hidden" accept="image/png, image/jpeg, image/jpg" />
            </div>

            {/* Metadaten */}
            <div className="grid grid-cols-4 gap-4 mb-8">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Rechnungsnr.</label>
                <input className={`${inputStyle} w-full`} type="text" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Rechnungsdatum</label>
                <input className={`${inputStyle} w-full`} type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Zahlungsziel</label>
                <select className={`${inputStyle} w-full`} value={paymentTerms} onChange={(e) => setPaymentTerms(Number(e.target.value))}>
                  <option value={7}>7 Tage</option>
                  <option value={14}>14 Tage</option>
                  <option value={30}>30 Tage</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Umsatzsteuer</label>
                <select className={`${inputStyle} w-full`} value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))}>
                  <option value={19}>19% (Regelsatz)</option>
                  <option value={7}>7% (Ermäßigt)</option>
                  <option value={0}>0% (Kleinunternehmer)</option>
                </select>
              </div>
            </div>

            {/* Adressen */}
            <div className="grid grid-cols-2 gap-6 mb-8">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Absender (Deine Daten)</label>
                <textarea className={`${inputStyle} w-full`} rows={4} value={sender} onChange={(e) => setSender(e.target.value)} />
              </div>
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Empfänger (Kunde)</label>
                  {/* Dropdown für gespeicherte Kunden */}
                  {customers.length > 0 && (
                    <div className="flex items-center gap-1">
                      <Users size={14} className="text-slate-400" />
                      <select 
                        className="text-xs p-1 bg-transparent border-none text-emerald-600 font-semibold focus:outline-none cursor-pointer hover:text-emerald-800"
                        onChange={handleCustomerSelect}
                        defaultValue=""
                      >
                        <option value="" disabled>Aus Adressbuch wählen...</option>
                        {customers.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <textarea className={`${inputStyle} w-full`} rows={4} value={recipient} onChange={(e) => setRecipient(e.target.value)} />
                {/* Button zum Speichern eines neuen Kunden */}
                <button 
                  onClick={saveCustomerToAddressBook}
                  className="mt-2 text-xs text-slate-400 hover:text-emerald-600 font-medium flex items-center gap-1 transition-colors"
                >
                  <Save size={14}/> Aktuellen Kunden ins Adressbuch speichern
                </button>
              </div>
            </div>

            {/* Posten mit flüssiger Ein- und Ausblendanimation */}
            <div className="mb-8">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Rechnungsposten</label>
              <div className="space-y-3">
                <AnimatePresence initial={false}>
                  {items.map((item, i) => (
                    <motion.div 
                      key={item.id || i}
                      initial={{ opacity: 0, height: 0, marginTop: 0 }}
                      animate={{ opacity: 1, height: "auto", marginTop: 12 }}
                      exit={{ opacity: 0, height: 0, marginTop: 0 }}
                      transition={{ type: "spring", bounce: 0, duration: 0.25 }}
                      className="flex gap-3 items-center overflow-hidden"
                    >
                      <input className={`${inputStyle} flex-1`} placeholder="Leistung / Beschreibung" value={item.desc} onChange={(e) => { const n = [...items]; n[i].desc = e.target.value; setItems(n); }} />
                      <div className="relative">
                        <input className={`${inputStyle} w-24 pl-4`} type="number" placeholder="Std" value={item.hours} onChange={(e) => { const n = [...items]; n[i].hours = Number(e.target.value); setItems(n); }} />
                        <span className="absolute right-3 top-3 text-slate-400 text-sm">h</span>
                      </div>
                      <div className="relative">
                        <input className={`${inputStyle} w-28 pl-4`} type="number" placeholder="Satz" value={item.rate} onChange={(e) => { const n = [...items]; n[i].rate = Number(e.target.value); setItems(n); }} />
                        <span className="absolute right-3 top-3 text-slate-400 text-sm">€</span>
                      </div>
                      <button onClick={() => setItems(items.filter((_, idx) => idx !== i))} className="p-3 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all">
                        <Trash2 size={20}/>
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
              <button 
                onClick={() => setItems([...items, { id: Date.now().toString(), desc: "", hours: 0, rate: 0 }])} 
                className="mt-4 px-4 py-2 bg-emerald-50 text-emerald-700 font-semibold rounded-lg text-sm flex items-center gap-2 hover:bg-emerald-100 transition-colors"
              >
                <Plus size={18}/> Neue Zeile hinzufügen
              </button>
            </div>

            {/* Berechnungen & Editierbarer Zahlungshinweis */}
            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 mb-8 space-y-4">
              <div className="flex justify-between items-center text-sm border-b border-slate-200 pb-2">
                <span className="text-slate-500 font-medium">Zwischensumme (Netto):</span>
                <span className="font-bold text-slate-800">{netAmount.toFixed(2)} €</span>
              </div>
              
              <div className="flex justify-between items-center text-sm border-b border-slate-200 pb-2">
                <span className="text-slate-500 font-medium">Umsatzsteuer ({taxRate}%):</span>
                <span className="font-bold text-slate-800">{taxAmount.toFixed(2)} €</span>
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="text-slate-700 font-bold uppercase tracking-wider text-sm">Gesamtbetrag (Brutto):</span>
                <span className="text-3xl font-black text-emerald-600 flex items-center gap-1">
                  {grossAmount.toFixed(2)} <Euro size={24} className="text-emerald-500"/>
                </span>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Zahlungshinweis (Frei bearbeitbar)</label>
                  {isEdited && (
                    <button onClick={() => { setIsEdited(false); setCustomPaymentText(generateDefaultPaymentText()); }} className="text-xs text-emerald-600 hover:text-emerald-800 flex items-center gap-1 font-medium">
                      <RefreshCw size={12}/> Auf Standard zurücksetzen
                    </button>
                  )}
                </div>
                <textarea className={`${inputStyle} w-full text-sm leading-relaxed border-emerald-200 focus:ring-emerald-500`} rows={3} value={customPaymentText} onChange={(e) => { setIsEdited(true); setCustomPaymentText(e.target.value); }} />
              </div>
              
              <div className="pt-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Fußzeile (Bankverbindung / Steuernummer)</label>
                <textarea className={`${inputStyle} w-full text-sm`} rows={3} value={bankDetails} onChange={(e) => setBankDetails(e.target.value)} />
              </div>
            </div>

            <motion.button 
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={generatePDF} 
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white p-5 rounded-2xl font-bold text-xl transition-all shadow-lg hover:shadow-xl flex justify-center items-center gap-3"
            >
              <FileText size={28} /> PDF generieren & archivieren
            </motion.button>
          </motion.div>
        )}

        {view === "dashboard" && (
          <motion.div key="dashboard" variants={pageVariants} initial="initial" animate="animate" exit="exit" className="space-y-6">
            {/* Kacheln mit versetztem Aufplopp-Effekt */}
            <div className="grid grid-cols-3 gap-6">
              {[
                { label: "Gesamter Umsatz", value: totalRevenue, icon: BarChart3, color: "blue" },
                { label: "Bereits bezahlt", value: paidRevenue, icon: CheckCircle2, color: "emerald" },
                { label: "Noch offen", value: pendingRevenue, icon: Clock, color: "amber" }
              ].map((stat, i) => (
                <motion.div 
                  key={stat.label}
                  custom={i}
                  variants={cardVariants}
                  initial="hidden"
                  animate="visible"
                  className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between"
                >
                  <div>
                    <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">{stat.label}</span>
                    <h3 className={`text-2xl font-black mt-1 ${stat.color === "emerald" ? "text-emerald-600" : stat.color === "amber" ? "text-amber-600" : "text-slate-900"}`}>{stat.value.toFixed(2)} €</h3>
                  </div>
                  <div className={`p-3 bg-${stat.color}-50 text-${stat.color}-600 rounded-xl`}><stat.icon size={24}/></div>
                </motion.div>
              ))}
            </div>

            <motion.div custom={3} variants={cardVariants} initial="hidden" animate="visible" className="bg-white rounded-3xl shadow-lg border border-slate-100 overflow-hidden">
              <div className="p-6 border-b border-slate-100 bg-slate-50">
                <h2 className="font-bold text-lg text-slate-800">Geschriebene Rechnungen</h2>
              </div>
              
              {history.length === 0 ? (
                <div className="p-12 text-center text-slate-400 space-y-2">
                  <FileText size={48} className="mx-auto text-slate-300" />
                  <p className="font-medium text-lg">Noch keine Rechnungen archiviert.</p>
                  <p className="text-sm">Generiere eine Rechnung im Editor, um sie hier zu tracken.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 text-xs font-bold uppercase tracking-wider bg-slate-50/50">
                        <th className="p-4 pl-6">Rechnungsnr.</th>
                        <th className="p-4">Datum</th>
                        <th className="p-4">Kunde</th>
                        <th className="p-4">Betrag (Brutto)</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 pr-6 text-right">Aktionen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                      <AnimatePresence initial={false}>
                        {history.map((inv) => (
                          <motion.tr 
                            key={inv.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 10 }}
                            transition={{ duration: 0.2 }}
                            className="hover:bg-slate-50/80 transition-colors"
                          >
                            <td className="p-4 pl-6 font-mono font-bold text-slate-900">{inv.number}</td>
                            <td className="p-4 text-slate-500">{new Date(inv.date).toLocaleDateString("de-DE")}</td>
                            <td className="p-4 font-medium">{inv.recipientName}</td>
                            <td className="p-4 font-bold text-slate-900">{inv.amount.toFixed(2)} €</td>
                            <td className="p-4">
                              <button 
                                onClick={() => toggleStatus(inv.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${inv.status === "Bezahlt" ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200" : "bg-amber-100 text-amber-800 hover:bg-amber-200"}`}
                              >
                                {inv.status === "Bezahlt" ? <CheckCircle2 size={14}/> : <Clock size={14} />}
                                {inv.status}
                              </button>
                            </td>
                            <td className="p-4 pr-6 flex justify-end gap-2">
                              <button 
                                onClick={() => reDownloadPDF(inv)}
                                className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                title="PDF erneut herunterladen"
                              >
                                <Download size={18}/>
                              </button>
                              <button 
                                onClick={() => deleteFromHistory(inv.id)}
                                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                title="Aus Historie löschen"
                              >
                                <Trash2 size={18}/>
                              </button>
                            </td>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    </tbody>
                  </table>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="mt-16 py-8 border-t border-slate-200 text-center text-slate-400 text-sm">
        <p>© 2026 Invoice Maker Pro. Alle Rechte vorbehalten.</p>
      </footer>
    </main>
  );
}