'use client';

import { useMemo, useState } from 'react';
import { CATS, TEMPLATE_FILES } from '../../lib/process';

const categoryEntries = Object.entries(CATS);

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        resolve(result.split(',')[1]);
      } else {
        reject(new Error('Could not convert file to base64'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function HomePage() {
  const [selectedCategory, setSelectedCategory] = useState('');
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('Select a category and upload a .xlsx file.');
  const [responseData, setResponseData] = useState(null);
  const [loading, setLoading] = useState(false);

  const category = useMemo(() => CATS[selectedCategory], [selectedCategory]);

  async function handleUpload(event) {
    const nextFile = event.target.files?.[0] ?? null;
    setResponseData(null);
    if (nextFile) {
      const ext = nextFile.name.split('.').pop().toLowerCase();
      if (!['xlsx', 'xls'].includes(ext)) {
        setStatus('Error: Invalid file format! Only Excel files (.xlsx, .xls) are supported.');
        setFile(null);
        return;
      }
      const maxSizeMB = 15;
      if (nextFile.size > maxSizeMB * 1024 * 1024) {
        setStatus(`Error: File size is too large! Maximum limit is ${maxSizeMB}MB.`);
        setFile(null);
        return;
      }
      setFile(nextFile);
      setStatus(`Ready to process: ${nextFile.name} (${(nextFile.size / (1024 * 1024)).toFixed(2)} MB)`);
    } else {
      setFile(null);
      setStatus('Select a category and upload a .xlsx file.');
    }
  }

  async function handleProcess() {
    if (!file || !selectedCategory) return;
    setLoading(true);
    setStatus('Processing file on the backend...');
    setResponseData(null);

    try {
      const fileData = await fileToBase64(file);
      const response = await fetch('/api/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, fileData, categoryKey: selectedCategory }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Request failed');
      }
      setResponseData(data);
      setStatus('Completed. Review the validation and download the CSV.');
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    if (!responseData?.csv) return;
    const blob = new Blob(['\uFEFF' + responseData.csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = responseData.downloadName || `output-${selectedCategory}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function downloadTemplate() {
    if (!selectedCategory) return;
    const fileName = TEMPLATE_FILES[selectedCategory];
    if (!fileName) {
      alert('Template not found for this category');
      return;
    }
    const encodedFileName = encodeURIComponent(fileName);
    const response = await fetch(`/templates/${encodedFileName}`);
    if (!response.ok) {
      alert('Template file not found');
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="container">
      <div className="header">
        <div>
          <p style={{ fontSize: '1.05rem', marginBottom: '8px', color: '#60a5fa' }}>Seller Upload Tool</p>
          <h1>Vercel-ready upload app</h1>
          <p>Upload a sample Excel file, validate required columns, and generate a CSV from the backend.</p>
        </div>
      </div>

      <div className="grid" style={{ gap: '22px' }}>
        <section className="card">
          <h2>1. Select category</h2>
          <div className="category-grid">
            {categoryEntries.map(([key, cat]) => (
              <button
                key={key}
                type="button"
                className={`category-button ${key === selectedCategory ? 'active' : ''}`}
                onClick={() => setSelectedCategory(key)}
              >
                <strong>{cat.icon} {cat.name}</strong>
                <span>{cat.required.length} required</span>
              </button>
            ))}
          </div>
        </section>

        {selectedCategory && (
          <section className="card">
            <h2>2. Template Download & File Upload</h2>
            <div className="tmpl-row">
              <div>
                <p style={{ fontWeight: 600, marginBottom: '3px' }}>{category.name} Template</p>
                <p style={{ fontSize: '11px', color: 'var(--muted)' }}>{category.required.length} required columns</p>
              </div>
              <button className="btn btn-o" onClick={downloadTemplate}>⬇ Template Download</button>
            </div>
            <div style={{ marginTop: '16px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {category.required.map(col => (
                  <span key={col} style={{ padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontFamily: 'monospace', border: '1px solid rgba(59, 130, 246, 0.4)', background: 'rgba(59, 130, 246, 0.08)', color: 'var(--acc)' }}>
                    {col}
                  </span>
                ))}
              </div>
            </div>
            <div style={{ marginTop: '20px' }}>
              <label style={{ border: '2px dashed rgba(148, 163, 184, 0.24)', borderRadius: '20px', padding: '28px', textAlign: 'center', color: '#cbd5e1', transition: 'border-color 0.2s ease, background 0.2s ease', display: 'block', cursor: 'pointer' }}>
                <span style={{ display: 'block', pointerEvents: 'none' }}>Click to choose a .xlsx file</span>
                <input type="file" accept=".xlsx,.xls" onChange={handleUpload} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
              </label>
            </div>
            <div className="actions">
              <button className="button primary" onClick={handleProcess} disabled={!file || loading}>
                {loading ? 'Processing…' : 'Process file'}
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={() => {
                  setFile(null);
                  setResponseData(null);
                  setStatus('Select a category and upload a .xlsx file.');
                }}
              >
                Reset
              </button>
            </div>
            <div className="message-box">{status}</div>
          </section>
        )}

        {selectedCategory && (
          <section className="card">
            <h2>3. Required columns</h2>
            <p style={{ color: '#94a3b8' }}>{category.required.join(', ')}</p>
          </section>
        )}

        {responseData && (
          <section className="card status-box">
            <div className="status-row">
              <div className="status-card">
                <strong>{responseData?.stats?.validRows ?? 0}</strong>
                <span>Valid names</span>
              </div>

              <div className="status-card">
                <strong>{responseData?.stats?.uniqueProducts ?? 0}</strong>
                <span>Products</span>
              </div>

              <div className="status-card">
                <strong>{responseData?.stats?.totalVariants ?? 0}</strong>
                <span>Rows in CSV</span>
              </div>

              <div className="status-card">
                <strong>{responseData?.errors?.length ?? 0}</strong>
                <span>Errors</span>
              </div>
            </div>

            <div className="download-card">
              <div>
                <strong>{responseData?.downloadName}</strong>
                <p style={{ color: '#94a3b8', margin: 0 }}>
                  {responseData?.stats?.message || 'CSV generated by backend'}
                </p>
              </div>

              <button className="button primary" onClick={handleDownload}>
                Download CSV
              </button>
            </div>

            {responseData?.errors?.length > 0 && (
              <div style={{ marginTop: '20px' }}>
                <h3>Errors</h3>

                <ul className="message-list">
                  {responseData?.errors?.slice(0, 10).map((error, index) => (
                    <li key={index}>
                      <span>ERR</span>
                      {error}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {responseData?.warnings?.length > 0 && (
              <div style={{ marginTop: '20px' }}>
                <h3>Warnings</h3>

                <ul className="message-list">
                  {responseData?.warnings?.slice(0, 10).map((warning, index) => (
                    <li key={index}>
                      <span>WARN</span>
                      {warning}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>

      <div className="footer">
        Tip: edit <code>vercel-app/lib/process.js</code> to add columns, and update the row builder in <code>vercel-app/app/api/process/route.js</code>.
      </div>
    </main>
  );
}
