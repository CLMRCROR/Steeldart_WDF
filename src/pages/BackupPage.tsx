import { useState } from 'react';
import { exportBackup, importBackup } from '../db';
import { Header, Page } from '../components/Layout';

export default function BackupPage() {
  const [msg, setMsg] = useState('');

  async function doExport() {
    const data = await exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const name = `steeldart-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    // su telefono/tablet prova prima la condivisione nativa (WhatsApp, Drive, mail…)
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return;
      } catch {
        /* annullato: ripiega sul download */
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function doImport(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const n = await importBackup(JSON.parse(await f.text()));
      setMsg(`Importazione completata: ${n} record aggiornati.`);
    } catch (err) {
      setMsg(`Errore: ${(err as Error).message}`);
    }
  }

  return (
    <>
      <Header title="Backup" back="/" />
      <Page>
        <p className="hint">
          I dati sono salvati solo su questo dispositivo. Esporta un backup per non perderli o per trasferirli su un
          altro telefono/tablet. L'importazione unisce i dati mantenendo la versione più recente di ogni record.
        </p>
        <button className="btn primary block" onClick={doExport}>
          Esporta backup
        </button>
        <label className="btn block spaced">
          Importa backup…
          <input type="file" accept="application/json,.json" onChange={doImport} hidden />
        </label>
        {msg && <p className="banner">{msg}</p>}
      </Page>
    </>
  );
}
