import { useState } from 'react';
import axios from 'axios';

export default function Upload() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState('');
  const API = import.meta.env.VITE_API_URL || 'http://localhost:8080';

  const upload = async () => {
    if (!file) return alert('Select a file');
    setStatus('Uploading and indexing...');
    const fd = new FormData();
    fd.append('file', file);
    try {
      const { data } = await axios.post(`${API}/ingest`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setStatus(`✅ Indexed ${data.chunks} chunks`);
    } catch (err: any) {
      setStatus(err.response?.data?.error || err.message);
    }
  };

  return (
    <div className="upload-page">
      <h2>📂 Upload Documents</h2>
      <p>These will be used for question answering.</p>
      <input type="file" accept=".pdf,.docx,.pptx"
        onChange={(e) => setFile(e.target.files?.[0] || null)} />
      <button onClick={upload}>Upload & Index</button>
      <p className="status">{status}</p>
    </div>
  );
}
