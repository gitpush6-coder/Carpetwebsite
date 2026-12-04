import React, { useCallback, useEffect, useState } from 'react';
import { Image, RefreshCw, Trash2, Upload } from 'lucide-react';
import api from '../../services/api';
import Loading from '../../components/Loading';
import './AdminMedia.css';

const FOLDERS = ['all', 'products', 'categories', 'collections', 'banners'];

const AdminMedia = () => {
  const [folder, setFolder] = useState('all');
  const [assets, setAssets] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAssets = useCallback(async (cursor) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/upload', { params: { folder, nextCursor: cursor || undefined } });
      const loaded = data?.data?.assets || [];
      setAssets((current) => cursor ? [...current, ...loaded] : loaded);
      setNextCursor(data?.data?.nextCursor || null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load media library.');
    } finally {
      setLoading(false);
    }
  }, [folder]);

  useEffect(() => { setAssets([]); setNextCursor(null); loadAssets(); }, [folder, loadAssets]);

  const uploadAsset = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const body = new FormData();
      body.append('image', file);
      body.append('folder', folder === 'all' ? 'products' : folder);
      await api.post('/upload', body, { headers: { 'Content-Type': 'multipart/form-data' } });
      setNotice('Image uploaded successfully.');
      await loadAssets();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to upload image.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const deleteAsset = async (asset) => {
    if (asset.isLegacy || asset.referenceCount > 0) return;
    if (!window.confirm('Delete this image permanently?')) return;
    setError('');
    try {
      await api.delete('/upload', { data: { publicId: asset.publicId } });
      setAssets((current) => current.filter((item) => item.publicId !== asset.publicId));
      setNotice('Media asset deleted.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to delete media asset.');
    }
  };

  return (
    <section className="admin-page admin-media-page">
      <header className="admin-products-toolbar">
        <div><span className="admin-eyebrow">Store management</span><h1>Media Library</h1><p>Browse MongoDB Atlas images and existing external image references.</p></div>
        <div className="admin-media-actions">
          <label className={`admin-button admin-media-upload${uploading ? ' is-uploading' : ''}`}>
            <Upload size={16} /> {uploading ? 'Uploading...' : 'Upload image'}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={uploadAsset} />
          </label>
          <button type="button" className="admin-button admin-button-muted" onClick={() => loadAssets()}><RefreshCw size={16} /> Refresh</button>
        </div>
      </header>
      <div className="admin-media-filter">
        <label>Folder
          <select value={folder} onChange={(event) => setFolder(event.target.value)}>
            {FOLDERS.map((name) => <option value={name} key={name}>{name === 'all' ? 'All media' : name}</option>)}
          </select>
        </label>
      </div>
      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}
      {error && <div className="admin-inline-error" role="alert">{error}<button type="button" onClick={() => loadAssets()}>Retry</button></div>}
      {loading ? <Loading message="Loading media assets..." /> : assets.length ? (
        <div className="admin-media-grid">
          {assets.map((asset) => (
            <article className="admin-media-card" key={asset.publicId}>
              <img src={asset.url} alt="" loading="lazy" />
              <div className="admin-media-card-details">
                <strong title={asset.filename || asset.publicId}>{asset.filename || asset.publicId.split('/').pop()}</strong>
                <small>{asset.isLegacy ? 'Existing external image' : `${asset.width} × ${asset.height} · ${asset.format?.toUpperCase()} · ${Math.ceil((asset.bytes || 0) / 1024)} KB`}</small>
                <div>
                  <small>{asset.isLegacy ? `Legacy · ${asset.sources?.join(', ') || 'external reference'}` : asset.folder}</small>
                  {asset.isLegacy ? <span className="admin-media-asset-state">Legacy</span> : asset.referenceCount > 0 ? <span className="admin-media-asset-state">In use ({asset.referenceCount})</span> : <button type="button" className="admin-icon-button is-danger" aria-label={`Delete ${asset.filename}`} title="Delete unused image" onClick={() => deleteAsset(asset)}><Trash2 size={15} /></button>}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : !error ? <div className="admin-state-card"><Image size={26} /><p>No media assets were returned for this folder.</p></div> : null}
      {!loading && nextCursor && <button className="admin-button admin-button-muted admin-media-more" type="button" onClick={() => loadAssets(nextCursor)}>Load more</button>}
    </section>
  );
};

export default AdminMedia;
