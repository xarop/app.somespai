'use client';

import { useState, useTransition, useOptimistic, useActionState, useEffect, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import type { Space } from '@/lib/schemas/space';
import { Icon } from '@/components/ui/icon';
import {
  setStatusAction,
  setFeaturedAction,
  assignSpaceOwnerAction,
  deleteSpaceAction,
  updateSpaceFullAction,
  getAdminReviewsAction,
  updateReviewAction,
  deleteReviewAction,
  getUsersAction,
  deleteUserAction,
  setUserAdminRoleAction,
  setUserPremiumRoleAction,
  getContactMessagesAction,
  setContactMessageReadAction,
  deleteContactMessageAction,
  bulkSetStatusAction,
  bulkDeleteAction,
} from './actions';
import { resizeImageFile } from '@/lib/images/resize-image';
import type { Review } from '@/lib/supabase/reviews';
import type { AdminUser, ContactMessage } from '@/lib/supabase/admin';

type StatusFilter = 'all' | 'active' | 'paused' | 'removed' | 'pending';
type TypeFilter = 'all' | 'storage' | 'workspace' | 'garden' | 'room' | 'parking';
type OwnerFilter = 'all' | 'none' | string;

const SPACE_TYPES = ['storage', 'workspace', 'garden', 'room', 'parking'] as const;

const AMENITY_GROUPS: Record<string, string[]> = {
  'Connectivitat': ['wifi', 'fiber', 'hot_desk', 'fixed_desk', 'monitor', 'locker'],
  'Reunions': ['meeting_room', 'event_space', 'whiteboard', 'podcast_studio'],
  'Confort': ['ac', 'heating', 'dimmable_light', 'hardwood_floor'],
  'Serveis': ['coffee', 'kitchen', 'printer', 'printer_3d'],
  'Pàrquing': ['covered', 'ev_charger', 'auto_gate', 'motorbike_ok', 'van_access'],
  'Accés': ['access_24h', 'cameras', 'parking', 'bike_parking'],
  'Exterior': ['terrace', 'bbq', 'pool', 'shade', 'sea_view', 'mountain_view'],
  'Equipament': ['projector', 'audio', 'tools', 'tables', 'chairs', 'electricity', 'water'],
  'Altres': ['community', 'reception', 'sustainable', 'campus', 'cellar', 'soundproofed'],
};

function formatPrice(priceCents: number, unit: string): string {  if (priceCents === 0) return '?';  const price = (priceCents / 100).toFixed(0);
  return `${price}€/${unit === 'month' ? 'mes' : unit === 'day' ? 'dia' : 'h'}`;
}

const STATUS_SYMBOL: Record<string, string> = {
  active: '●', paused: '⏸', removed: '✕', pending: '○',
};

function StatusBadge({ status }: { status: string }) {
  const t = useTranslations('admin');
  const label = (t as (k: string) => string)(`filter_${status}`) ?? status;
  return <span className={`status-badge status-badge--${status}`} title={label}>{STATUS_SYMBOL[status] ?? '?'}</span>;
}

function TypeBadge({ type }: { type: string }) {
  const t = useTranslations('filter');
  const label = (t as (k: string) => string)(type) ?? type;
  return (
    <span className={`type-badge type-badge--${type}`} title={label}>
      <Icon name={type as 'storage' | 'workspace' | 'garden' | 'room' | 'parking'} size={13} />
    </span>
  );
}

/* ── Admin reviews section ───────────────────────────────────────────────── */

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="admin-star-picker">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)}
          className={`admin-star-btn${n <= value ? ' admin-star-btn--on' : ''}`}>
          ★
        </button>
      ))}
    </div>
  );
}

function ReviewsSection({ spaceId }: { spaceId: string }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editBody, setEditBody] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getAdminReviewsAction(spaceId).then((r) => { setReviews(r); setLoading(false); });
  }, [spaceId]);

  function startEdit(r: Review) {
    setEditingId(r.id);
    setEditRating(r.rating);
    setEditBody(r.body ?? '');
  }

  async function saveEdit() {
    if (!editingId) return;
    setSaving(true);
    const r = reviews.find((x) => x.id === editingId)!;
    await updateReviewAction(editingId, r.spaceId, editRating, editBody || null);
    setReviews((prev) =>
      prev.map((x) => x.id === editingId ? { ...x, rating: editRating, body: editBody || null } : x),
    );
    setEditingId(null);
    setSaving(false);
  }

  async function confirmDelete(id: string) {
    const r = reviews.find((x) => x.id === id)!;
    await deleteReviewAction(id, r.spaceId);
    setReviews((prev) => prev.filter((x) => x.id !== id));
    setConfirmDeleteId(null);
  }

  if (loading) return <p className="field__hint">Carregant ressenyes…</p>;
  if (reviews.length === 0) return <p className="field__hint">Cap ressenya per a aquest espai.</p>;

  return (
    <div className="admin-reviews">
      {reviews.map((r) => (
        <div key={r.id} className="admin-review-item">
          {editingId === r.id ? (
            <div className="admin-review-edit">
              <StarPicker value={editRating} onChange={setEditRating} />
              <textarea
                className="field__input field__textarea"
                rows={3}
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
              />
              <div className="admin-review-edit-actions">
                <button type="button" data-variant="primary" onClick={saveEdit} disabled={saving}>
                  {saving ? 'Desant…' : 'Desa'}
                </button>
                <button type="button" onClick={() => setEditingId(null)} disabled={saving}>
                  Cancel·la
                </button>
              </div>
            </div>
          ) : confirmDeleteId === r.id ? (
            <div className="admin-review-confirm-delete">
              <span>Eliminar aquesta ressenya?</span>
              <button type="button" data-variant="danger" onClick={() => confirmDelete(r.id)}>Sí</button>
              <button type="button" onClick={() => setConfirmDeleteId(null)}>No</button>
            </div>
          ) : (
            <div className="admin-review-view">
              <div className="admin-review-meta">
                <span className="admin-review-author">{r.authorEmail}</span>
                <span className="admin-review-stars">
                  {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}
                </span>
                <span className="admin-review-date">
                  {new Date(r.createdAt).toLocaleDateString('ca-ES')}
                </span>
              </div>
              {r.body && <p className="admin-review-body">{r.body}</p>}
              <div className="admin-review-actions">
                <button type="button" className="admin-action-btn" onClick={() => startEdit(r)}>
                  Editar
                </button>
                <button type="button" className="admin-action-btn admin-action-btn--delete"
                  onClick={() => setConfirmDeleteId(r.id)}>
                  Eliminar
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ── Full edit modal ─────────────────────────────────────────────────────── */

interface EditModalProps {
  space: Space;
  onClose: () => void;
  onSuccess: () => void;
}

function EditModal({ space, onClose, onSuccess }: EditModalProps) {
  const t = useTranslations('admin');
  const tFilter = useTranslations('filter');
  const tAmenity = useTranslations('amenity');
  const tPublish = useTranslations('publish');
  const locale = useLocale();

  const boundAction = updateSpaceFullAction.bind(null, space.id);
  const [state, formAction, isPending] = useActionState(boundAction, null);

  useEffect(() => {
    if (state === 'ok') { onSuccess(); onClose(); }
  }, [state, onClose, onSuccess]);

  const [keptPhotos, setKeptPhotos] = useState<string[]>(space.photos);
  const [newPreviews, setNewPreviews] = useState<string[]>([]);
  const [lat, setLat] = useState(String(space.lat));
  const [lng, setLng] = useState(String(space.lng));
  const [geoState, setGeoState] = useState<'idle' | 'loading' | 'error'>('idle');
  const addressRef = useRef<HTMLInputElement>(null);

  const [users, setUsers] = useState<AdminUser[]>([]);
  useEffect(() => {
    getUsersAction().then(({ data }) => setUsers(data));
  }, []);

  async function geocode() {
    const addr = addressRef.current?.value;
    if (!addr) return;
    setGeoState('loading');
    try {
      const res = await fetch('/api/geo/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: addr, language: locale }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.lat && data.lng) {
        setLat(String(data.lat));
        setLng(String(data.lng));
        setGeoState('idle');
      } else {
        setGeoState('error');
      }
    } catch {
      setGeoState('error');
    }
  }

  async function handleNewPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const files = Array.from(input.files ?? []).slice(0, 10);
    // Downscale to a mobile-friendly size, then write the resized files back
    // into the input so the form submits the smaller versions.
    const resized = await Promise.all(files.map(f => resizeImageFile(f)));
    try {
      const dt = new DataTransfer();
      resized.forEach(f => dt.items.add(f));
      input.files = dt.files;
    } catch { /* DataTransfer not supported (rare) */ }
    setNewPreviews(resized.map(f => URL.createObjectURL(f)));
  }

  return (
    <div className="admin-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal admin-modal--full">
        <header className="admin-modal__header">
          <h2>{t('editTitle')} — {space.slug}</h2>
          <button type="button" className="admin-modal__close" onClick={onClose}>✕</button>
        </header>

        <form action={formAction} className="admin-modal__body">
          {state && state !== 'ok' && <div className="form-error">{state}</div>}

          {/* ── Bàsic ── */}
          <fieldset className="fieldset">
            <legend className="fieldset__legend">{tPublish('sectionBasic')}</legend>

            <div className="field">
              <span className="field__label">Propietari</span>
              <select name="owner_id" className="field__input" defaultValue={space.ownerId ?? ''}>
                <option value="">— Sense propietari —</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.displayName ? `${u.displayName} · ${u.email}` : u.email}
                  </option>
                ))}
              </select>
            </div>

            <label className="field">
              <span className="field__label">{tPublish('fieldTitle')} *</span>
              <input name="title" type="text" className="field__input" required maxLength={120}
                defaultValue={space.title} />
            </label>

            <div className="field">
              <span className="field__label">{tPublish('fieldType')} *</span>
              <div className="type-picker">
                {SPACE_TYPES.map(type => (
                  <label key={type} className="type-option">
                    <input type="radio" name="type" value={type} required
                      defaultChecked={space.type === type} />
                    <span><Icon name={type} size={18} />{tFilter(type)}</span>
                  </label>
                ))}
              </div>
            </div>

            <label className="field">
              <span className="field__label">{tPublish('fieldDescription')}</span>
              <textarea name="description" className="field__input field__textarea"
                rows={4} maxLength={2000} defaultValue={space.description ?? ''} />
            </label>
          </fieldset>

          {/* ── Estat i destacat ── */}
          <fieldset className="fieldset">
            <legend className="fieldset__legend">{t('sectionStatus')}</legend>
            <div className="field-row">
              <div className="field">
                <span className="field__label">{t('fieldStatus')}</span>
                <select name="status" className="field__input field__select" defaultValue={space.status}>
                  <option value="active">{t('statusActive')}</option>
                  <option value="paused">{t('statusPaused')}</option>
                  <option value="removed">{t('statusRemoved')}</option>
                </select>
              </div>
              <div className="field" style={{ justifyContent: 'flex-end' }}>
                <label className="checkbox-item admin-featured-check">
                  <input type="checkbox" name="is_featured" value="true"
                    defaultChecked={space.isFeatured} />
                  <span>{t('fieldFeatured')}</span>
                </label>
              </div>
            </div>
          </fieldset>

          {/* ── Preu ── */}
          <fieldset className="fieldset">
            <legend className="fieldset__legend">{tPublish('sectionPricing')}</legend>
            <div className="field-row">
              <label className="field field--grow">
                <span className="field__label">{tPublish('fieldPrice')} *</span>
                <input name="price" type="number" className="field__input" required min="0" step="0.01"
                  defaultValue={(space.priceCents / 100).toFixed(2)} />
              </label>
              <div className="field">
                <span className="field__label">{tPublish('fieldPriceUnit')}</span>
                <select name="price_unit" className="field__input field__select" defaultValue={space.priceUnit}>
                  <option value="month">{tPublish('unitMonth')}</option>
                  <option value="day">{tPublish('unitDay')}</option>
                  <option value="hour">{tPublish('unitHour')}</option>
                </select>
              </div>
              <label className="field">
                <span className="field__label">{tPublish('fieldSize')}</span>
                <input name="size_m2" type="number" className="field__input" min="0" step="0.1"
                  defaultValue={space.sizeM2 ?? ''} />
              </label>
            </div>
          </fieldset>

          {/* ── Ubicació ── */}
          <fieldset className="fieldset">
            <legend className="fieldset__legend">{tPublish('sectionLocation')}</legend>
            <div className="field-row field-row--address">
              <label className="field field--grow">
                <span className="field__label">{tPublish('fieldAddress')}</span>
                <input ref={addressRef} name="address" type="text" className="field__input"
                  defaultValue={space.address ?? ''} onBlur={geocode} />
              </label>
              <button type="button" className="field__geo-btn" onClick={geocode}
                disabled={geoState === 'loading'}>
                <Icon name="pin" size={16} />
              </button>
            </div>
            {geoState === 'loading' && <p className="field__hint">{tPublish('geolocating')}</p>}
            {geoState === 'error' && <p className="field__hint field__hint--error">{tPublish('geoError')}</p>}
            {lat && lng && geoState !== 'error' && (
              <p className="field__hint">📍 {parseFloat(lat).toFixed(5)}, {parseFloat(lng).toFixed(5)}</p>
            )}
            <input type="hidden" name="lat" value={lat} />
            <input type="hidden" name="lng" value={lng} />

            <div className="field-row">
              <label className="field field--grow">
                <span className="field__label">{tPublish('fieldNeighborhood')}</span>
                <input name="neighborhood" type="text" className="field__input"
                  defaultValue={space.neighborhood ?? ''} />
              </label>
              <label className="field field--grow">
                <span className="field__label">{tPublish('fieldCity')}</span>
                <input name="city" type="text" className="field__input"
                  defaultValue={space.city ?? ''} />
              </label>
              <label className="field field--grow">
                <span className="field__label">{t('fieldRegion')}</span>
                <input name="region" type="text" className="field__input"
                  defaultValue={space.region ?? ''} />
              </label>
            </div>
          </fieldset>

          {/* ── Equipaments ── */}
          <fieldset className="fieldset">
            <legend className="fieldset__legend">{tPublish('sectionAmenities')}</legend>
            {Object.entries(AMENITY_GROUPS).map(([group, items]) => (
              <div key={group} className="amenity-group">
                <p className="amenity-group__label">{group}</p>
                <div className="checkbox-grid">
                  {items.map(id => (
                    <label key={id} className="checkbox-item">
                      <input type="checkbox" name="amenities" value={id}
                        defaultChecked={space.amenities.includes(id)} />
                      <span>{tAmenity(id as Parameters<typeof tAmenity>[0])}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>

          {/* ── Fotos ── */}
          <fieldset className="fieldset">
            <legend className="fieldset__legend">{tPublish('sectionPhotos')}</legend>

            {keptPhotos.length > 0 && (
              <div className="admin-photo-grid">
                {keptPhotos.map((url, i) => (
                  <div key={i} className="admin-photo-item">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" className="admin-photo-thumb" />
                    <button
                      type="button"
                      className="admin-photo-remove"
                      onClick={() => setKeptPhotos(p => p.filter((_, j) => j !== i))}
                      aria-label="Eliminar foto"
                    >✕</button>
                    <input type="hidden" name="kept_photo" value={url} />
                  </div>
                ))}
              </div>
            )}

            <label className="field">
              <span className="field__label field__hint">{tPublish('photosHelp')}</span>
              <input name="new_photos" type="file" className="field__input" multiple accept="image/*"
                onChange={handleNewPhotos} />
            </label>

            {newPreviews.length > 0 && (
              <div className="photo-previews">
                {newPreviews.map((src, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={src} alt="" className="photo-preview" />
                ))}
              </div>
            )}
          </fieldset>

          {/* ── Contacte ── */}
          <fieldset className="fieldset">
            <legend className="fieldset__legend">{tPublish('sectionContact')}</legend>
            <label className="field">
              <span className="field__label">{tPublish('fieldWeb')}</span>
              <input name="web" type="url" className="field__input" placeholder="https://"
                defaultValue={space.web ?? ''} />
            </label>
            <label className="field">
              <span className="field__label">{tPublish('fieldPhone')}</span>
              <input name="phone" type="tel" className="field__input"
                defaultValue={space.phone ?? ''} />
            </label>
            <label className="field">
              <span className="field__label">{tPublish('fieldEmail')}</span>
              <input name="email_contact" type="email" className="field__input"
                defaultValue={space.emailContact ?? ''} />
            </label>
            <label className="field">
              <span className="field__label">{tPublish('fieldWhatsapp')}</span>
              <input name="whatsapp" type="tel" className="field__input"
                defaultValue={space.whatsapp ?? ''} />
            </label>
            <div className="field">
              <span className="field__label">{tPublish('contactDefault')}</span>
              <div className="type-picker">
                {(['web', 'phone', 'email', 'whatsapp'] as const).map(opt => (
                  <label key={opt} className="type-option">
                    <input type="radio" name="contact_default" value={opt}
                      defaultChecked={space.contactDefault === opt} />
                    <span>{tPublish(`contact_${opt}` as Parameters<typeof tPublish>[0])}</span>
                  </label>
                ))}
              </div>
            </div>
          </fieldset>

          <div className="admin-modal__footer">
            <button type="button" onClick={onClose} disabled={isPending}>{t('cancel')}</button>
            <button type="submit" data-variant="primary" disabled={isPending}>
              {isPending ? t('saving') : t('save')}
            </button>
          </div>
        </form>

        {/* Reviews — outside <form> so buttons don't submit */}
        <div className="admin-modal__reviews">
          <h3 className="admin-reviews-title">Ressenyes</h3>
          <ReviewsSection spaceId={space.id} />
        </div>
      </div>
    </div>
  );
}

/* ── Confirm dialog ──────────────────────────────────────────────────────── */

function ConfirmDialog({ message, onConfirm, onCancel }: {
  message: string; onConfirm: () => void; onCancel: () => void;
}) {
  const t = useTranslations('admin');
  return (
    <div className="admin-modal-overlay" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="admin-modal admin-modal--sm">
        <p className="admin-modal__confirm-msg">{message}</p>
        <div className="admin-modal__footer">
          <button type="button" onClick={onCancel}>{t('cancel')}</button>
          <button type="button" data-variant="danger" onClick={onConfirm}>{t('confirm')}</button>
        </div>
      </div>
    </div>
  );
}

/* ── Users tab ───────────────────────────────────────────────────────────── */

function UsersTab({ onCountChange, mainAdminEmail, onViewUserSpaces }: { onCountChange?: (n: number) => void; mainAdminEmail?: string; onViewUserSpaces?: (userId: string) => void }) {
  const t = useTranslations('admin');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const router = useRouter();

  useEffect(() => { setPage(1); }, [searchQuery]);
  useEffect(() => { handleRefresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleRefresh() {
    setLoading(true);
    setError(null);
    const { data, error: err } = await getUsersAction();
    if (err) setError(err);
    else { setUsers(data); onCountChange?.(data.length); }
    setLoading(false);
  }

  async function handleToggleAdmin(id: string, currentlyAdmin: boolean) {
    await setUserAdminRoleAction(id, !currentlyAdmin);
    setUsers(prev => prev.map(u => u.id === id ? { ...u, isAdmin: !currentlyAdmin } : u));
    router.refresh();
  }

  async function handleTogglePremium(id: string, currentlyPremium: boolean) {
    await setUserPremiumRoleAction(id, !currentlyPremium);
    setUsers(prev => prev.map(u => u.id === id ? { ...u, isPremium: !currentlyPremium } : u));
  }

  async function handleDelete(id: string) {
    setConfirmDeleteId(null);
    await deleteUserAction(id);
    setUsers(prev => prev.filter(u => u.id !== id));
    router.refresh();
  }

  function formatDate(iso: string | null) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('ca-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  const filtered = users.filter(u => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return u.email.toLowerCase().includes(q) || (u.displayName ?? '').toLowerCase().includes(q);
  });
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (loading && users.length === 0) return <p className="admin-empty">Carregant usuaris…</p>;
  if (error) return (
    <div className="admin-empty">
      <p style={{ color: 'var(--danger)', marginBottom: 'var(--s-3)' }}>{error}</p>
      <button type="button" className="admin-action-btn" onClick={handleRefresh}>{t('refresh')}</button>
    </div>
  );

  return (
    <div className="admin-dashboard">
      <div className="admin-stats">
        <div className="admin-stat">
          <span className="admin-stat__value">{users.length}</span>
          <span className="admin-stat__label">{t('statsUsers')}</span>
        </div>
        <div className="admin-stat admin-stat--active">
          <span className="admin-stat__value">{users.filter(u => u.spacesCount > 0).length}</span>
          <span className="admin-stat__label">{t('statsUsersWithSpaces')}</span>
        </div>
      </div>

      <div className="admin-search-wrap">
        <Icon name="search" size={16} />
        <input
          type="search"
          className="admin-search-input"
          placeholder={t('searchUsersPlaceholder')}
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
        <button type="button" className="admin-action-btn" onClick={handleRefresh} disabled={loading}
          style={{ marginLeft: 'auto' }}>
          {loading ? '…' : t('refresh')}
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>{t('colEmail')}</th>
              <th>{t('colDisplayName')}</th>
              <th>{t('colJoined')}</th>
              <th>{t('colLastLogin')}</th>
              <th className="admin-cell--center">{t('colSpacesCount')}</th>
              <th>{t('colActions')}</th>
            </tr>
          </thead>
          <tbody>
            {paged.map(user => (
              <tr key={user.id} className="admin-row admin-row--active" style={{ backgroundColor: (user.isAdmin || user.email === mainAdminEmail) ? 'color-mix(in srgb, var(--primary) 40%, transparent)' : undefined }}>
                <td className="admin-cell admin-cell--title">
                  {user.email}
                  {(user.isAdmin || user.email === mainAdminEmail) && (
                    <span style={{ marginLeft: '6px', fontSize: '0.75rem', padding: '2px 5px', background: 'var(--primary)', color: 'var(--brand-ink)', borderRadius: '4px', fontWeight: 'bold' }}>
                      Admin
                    </span>
                  )}
                  {user.isPremium && (
                    <span style={{ marginLeft: '6px', fontSize: '0.75rem', padding: '2px 5px', background: 'var(--gold)', color: '#fff', borderRadius: '4px', fontWeight: 'bold' }}>
                      Premium
                    </span>
                  )}
                </td>
                <td>{user.displayName ?? <span style={{ color: 'var(--ink-mute)' }}>—</span>}</td>
                <td>{formatDate(user.createdAt)}</td>
                <td>{formatDate(user.lastSignIn)}</td>
                <td className="admin-cell--center">
                  {user.spacesCount > 0
                    ? (
                      onViewUserSpaces ? (
                        <button
                          type="button"
                          className="inline-link"
                          style={{ fontWeight: 'bold' }}
                          onClick={() => onViewUserSpaces(user.id)}
                          title={`Veure els ${user.spacesCount} espais d'aquest usuari`}
                        >
                          {user.spacesCount}
                        </button>
                      ) : (
                        <strong>{user.spacesCount}</strong>
                      )
                    )
                    : <span style={{ color: 'var(--ink-mute)' }}>0</span>}
                </td>
                <td>
                  <div className="admin-actions">
                    <button
                      type="button"
                      className={`admin-icon-btn${user.isPremium ? ' admin-icon-btn--active' : ''}`}
                      onClick={() => handleTogglePremium(user.id, user.isPremium)}
                      title={user.isPremium ? 'Treure Premium' : 'Fer Premium'}
                      aria-label={user.isPremium ? 'Treure Premium' : 'Fer Premium'}
                      style={user.isPremium ? { borderColor: 'var(--gold)', color: 'var(--gold)' } : undefined}
                    >
                      <Icon name="star" size={13} />
                    </button>
                    {user.email !== mainAdminEmail && (
                      <button
                        type="button"
                        className={`admin-icon-btn${user.isAdmin ? ' admin-icon-btn--active' : ''}`}
                        onClick={() => handleToggleAdmin(user.id, user.isAdmin)}
                        title={user.isAdmin ? 'Treure Admin' : 'Fer Admin'}
                        aria-label={user.isAdmin ? 'Treure Admin' : 'Fer Admin'}
                        style={user.isAdmin ? { borderColor: 'var(--primary)', color: 'var(--primary-ink)' } : undefined}
                      >
                        <Icon name="shield" size={13} />
                      </button>
                    )}
                    {user.email !== mainAdminEmail && (
                      <button
                        type="button"
                        className="admin-icon-btn admin-icon-btn--delete"
                        onClick={() => setConfirmDeleteId(user.id)}
                        title={t('deleteUser')}
                        aria-label={t('deleteUser')}
                      >
                        <Icon name="trash" size={13} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="admin-empty">{t('emptyUsers')}</p>}
      </div>
      <Pagination total={filtered.length} page={page} pageSize={pageSize} onPage={setPage} onPageSize={(s) => { setPageSize(s); setPage(1); }} />

      {confirmDeleteId && (
        <ConfirmDialog
          message={t('deleteUserConfirm')}
          onConfirm={() => handleDelete(confirmDeleteId)}
          onCancel={() => setConfirmDeleteId(null)}
        />
      )}
    </div>
  );
}

/* ── Messages tab ────────────────────────────────────────────────────────── */

function splitSubjectAndBody(raw: string): { subject: string; body: string } {
  const normalized = raw.trim();
  const sepIdx = normalized.indexOf('\n\n');
  if (sepIdx > 0 && sepIdx <= 180) {
    const firstLine = normalized.slice(0, sepIdx).trim();
    if (!firstLine.includes('\n')) {
      return { subject: firstLine, body: normalized.slice(sepIdx + 2).trim() };
    }
  }
  const firstSentence = normalized.split('\n')[0].trim();
  const subject =
    firstSentence.length > 90
      ? `${firstSentence.slice(0, 87).trimEnd()}…`
      : firstSentence || '(Sense assumpte)';
  return { subject, body: normalized };
}

function findLinkedSpace(message: string, senderName: string, spaces: Space[]): Space | null {
  // 1) Match explicit /espai/<slug> URL in message body
  const urlMatch = message.match(/\/espai\/([^/\s?#)\]'"]+)/i);
  if (urlMatch) {
    const rawSlug = urlMatch[1];
    let decoded = rawSlug;
    try { decoded = decodeURIComponent(rawSlug); } catch { /* ignore */ }
    const bySlug = spaces.find(s => s.slug === rawSlug || s.slug === decoded);
    if (bySlug) return bySlug;
  }

  // 2) Fallback: unique match by sender name against space title (e.g. "Creative Coworking")
  const cleanName = senderName.split(/[·—–]/)[0].trim().toLowerCase();
  if (cleanName.length >= 5) {
    const matches = spaces.filter(s => s.title.toLowerCase().includes(cleanName));
    if (matches.length === 1) return matches[0];
  }

  return null;
}

function MessagesTab({
  spaces,
  onEditSpace,
  onOwnerAssigned,
  onCountChange,
}: {
  spaces: Space[];
  onEditSpace: (space: Space) => void;
  onOwnerAssigned: (spaceId: string, ownerId: string) => void;
  onCountChange?: (counts: { unread: number; total: number }) => void;
}) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmAssign, setConfirmAssign] = useState<{ space: Space; user: AdminUser } | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    handleRefresh();
    getUsersAction().then(({ data }) => {
      if (data) setUsers(data);
    }).catch(() => { /* ignore */ });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleConfirmAssignOwner() {
    if (!confirmAssign) return;
    setAssigning(true);
    try {
      await assignSpaceOwnerAction(confirmAssign.space.id, confirmAssign.user.id);
      onOwnerAssigned(confirmAssign.space.id, confirmAssign.user.id);
      setConfirmAssign(null);
    } finally {
      setAssigning(false);
    }
  }

  function updateCounts(msgs: ContactMessage[]) {
    onCountChange?.({ unread: msgs.filter(m => !m.read).length, total: msgs.length });
  }

  async function handleRefresh() {
    setLoading(true);
    setError(null);
    const { data, error: err } = await getContactMessagesAction();
    if (err) setError(err);
    else { setMessages(data); updateCounts(data); }
    setLoading(false);
  }

  async function handleToggleRead(msg: ContactMessage) {
    await setContactMessageReadAction(msg.id, !msg.read);
    setMessages(prev => {
      const next = prev.map(m => m.id === msg.id ? { ...m, read: !m.read } : m);
      updateCounts(next);
      return next;
    });
  }

  async function handleDelete(id: string) {
    setConfirmDeleteId(null);
    await deleteContactMessageAction(id);
    setMessages(prev => {
      const next = prev.filter(m => m.id !== id);
      updateCounts(next);
      return next;
    });
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleString('ca-ES', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  const TYPE_LABELS: Record<string, string> = {
    space: 'Contactar espai',
    bug: t('typeBug'),
    suggestion: t('typeSuggestion'),
    question: t('typeQuestion'),
    other: t('typeOther'),
  };

  function formatMessageForCopy(msg: ContactMessage): string {
    const { subject, body } = splitSubjectAndBody(msg.message);
    return [
      `### ${subject}`,
      `- **De:** ${msg.name} <${msg.email}>`,
      `- **Motiu:** ${TYPE_LABELS[msg.type] ?? msg.type}`,
      `- **Data:** ${formatDate(msg.createdAt)}`,
      `- **Estat:** ${msg.read ? 'Llegit' : 'No llegit'}`,
      '',
      body,
    ].join('\n');
  }

  async function handleCopyMessage(msg: ContactMessage) {
    try {
      await navigator.clipboard.writeText(formatMessageForCopy(msg));
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(prev => prev === msg.id ? null : prev), 2000);
    } catch {
      /* ignore clipboard error */
    }
  }

  async function handleCopyAll() {
    try {
      const text = messages.map(formatMessageForCopy).join('\n\n---\n\n');
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      /* ignore clipboard error */
    }
  }

  if (loading && messages.length === 0) return <p className="admin-empty">Carregant missatges…</p>;
  if (error) return (
    <div className="admin-empty">
      <p style={{ color: 'var(--danger)', marginBottom: 'var(--s-3)' }}>{error}</p>
      <button type="button" className="admin-action-btn" onClick={handleRefresh}>{t('refresh')}</button>
    </div>
  );

  const unread = messages.filter(m => !m.read).length;
  const paged = messages.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="admin-messages">
      <div className="admin-stats">
        <div className="admin-stat">
          <span className="admin-stat__value">{messages.length}</span>
          <span className="admin-stat__label">{t('tabMessages')}</span>
        </div>
        {unread > 0 && (
          <div className="admin-stat admin-stat--active">
            <span className="admin-stat__value">{unread}</span>
            <span className="admin-stat__label">No llegits</span>
          </div>
        )}
        <div className="admin-messages__toolbar">
          {messages.length > 0 && (
            <button type="button" className="admin-action-btn" onClick={handleCopyAll}>
              {copiedAll ? 'Copiat!' : 'Copiar tot'}
            </button>
          )}
          <button type="button" className="admin-action-btn" onClick={handleRefresh} disabled={loading}>
            {loading ? '…' : t('refresh')}
          </button>
        </div>
      </div>

      {messages.length === 0 ? (
        <p className="admin-empty">{t('noMessages')}</p>
      ) : (
        <div className="admin-message-list">
          {paged.map(msg => {
            const { subject, body } = splitSubjectAndBody(msg.message);
            const isOpen = expandedId === msg.id;
            const linkedSpace = findLinkedSpace(msg.message, msg.name, spaces);
            const matchedUser = users.find(
              u => u.email?.toLowerCase() === msg.email.toLowerCase(),
            ) ?? null;
            const isAlreadyOwner = Boolean(
              linkedSpace && matchedUser && linkedSpace.ownerId === matchedUser.id,
            );
            const spaceHref = linkedSpace
              ? `${locale === 'ca' ? '' : `/${locale}`}/espai/${encodeURIComponent(linkedSpace.slug)}`
              : null;
            return (
              <article
                key={msg.id}
                className={`admin-message${msg.read ? '' : ' admin-message--unread'}`}
                data-open={isOpen ? 'true' : 'false'}
              >
                <button
                  type="button"
                  className="admin-message__trigger"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedId(isOpen ? null : msg.id)}
                >
                  <div className="admin-message__main">
                    <span className="admin-message__dot" aria-hidden="true" />
                    <div className="admin-message__meta">
                      <span className="admin-message__subject">{subject}</span>
                      <span className="admin-message__submeta">
                        <span className="admin-message__from">{msg.name}</span>
                        <span>·</span>
                        <span className="admin-message__email">{msg.email}</span>
                      </span>
                    </div>
                  </div>
                  <div className="admin-message__right">
                    <span className="admin-message__type">{TYPE_LABELS[msg.type] ?? msg.type}</span>
                    <span className="admin-message__date">{formatDate(msg.createdAt)}</span>
                    <span className="admin-message__chevron" aria-hidden="true">▸</span>
                  </div>
                </button>

                {isOpen && (
                  <div className="admin-message__panel">
                    <p className="admin-message__body">{body}</p>
                    <div className="admin-message__actions">
                      {linkedSpace && (
                        <>
                          <button
                            type="button"
                            className="admin-icon-btn"
                            onClick={() => onEditSpace(linkedSpace)}
                            title={`Editar espai: ${linkedSpace.title}`}
                            aria-label={`Editar espai: ${linkedSpace.title}`}
                          >
                            <Icon name="pencil" size={13} />
                          </button>
                          {spaceHref && (
                            <a
                              className="admin-icon-btn"
                              href={spaceHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Veure espai: ${linkedSpace.title}`}
                              aria-label={`Veure espai: ${linkedSpace.title}`}
                            >
                              <Icon name="externalLink" size={13} />
                            </a>
                          )}
                          {matchedUser ? (
                            <button
                              type="button"
                              className={`admin-icon-btn${isAlreadyOwner ? ' admin-icon-btn--active' : ''}`}
                              disabled={isAlreadyOwner || assigning}
                              onClick={() => setConfirmAssign({ space: linkedSpace, user: matchedUser })}
                              title={
                                isAlreadyOwner
                                  ? `${matchedUser.email} ja és el propietari`
                                  : `Donar propietat de «${linkedSpace.title}» a ${matchedUser.email}`
                              }
                              aria-label={
                                isAlreadyOwner
                                  ? 'Ja és el propietari'
                                  : 'Donar propietat de l\'espai'
                              }
                              style={isAlreadyOwner ? { borderColor: 'var(--success)', color: 'var(--success)' } : undefined}
                            >
                              <Icon name={isAlreadyOwner ? 'check' : 'user'} size={13} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="admin-icon-btn"
                              disabled
                              title={`No es pot assignar propietat: ${msg.email} no està registrat`}
                              aria-label="Usuari no registrat"
                              style={{ opacity: 0.4, cursor: 'not-allowed' }}
                            >
                              <Icon name="userOff" size={13} />
                            </button>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        className="admin-icon-btn"
                        onClick={() => handleCopyMessage(msg)}
                        title={copiedId === msg.id ? 'Copiat!' : 'Copiar missatge'}
                        aria-label={copiedId === msg.id ? 'Copiat!' : 'Copiar missatge'}
                        style={copiedId === msg.id ? { borderColor: 'var(--success)', color: 'var(--success)' } : undefined}
                      >
                        <Icon name={copiedId === msg.id ? 'check' : 'copy'} size={13} />
                      </button>
                      <a
                        className="admin-icon-btn"
                        href={`mailto:${msg.email}?subject=${encodeURIComponent(`Re: ${subject}`)}`}
                        title={`Respondre a ${msg.email}`}
                        aria-label={`Respondre a ${msg.email}`}
                      >
                        <Icon name="mail" size={13} />
                      </a>
                      <button
                        type="button"
                        className={`admin-icon-btn${msg.read ? ' admin-icon-btn--active' : ''}`}
                        onClick={() => handleToggleRead(msg)}
                        title={msg.read ? t('markUnread') : t('markRead')}
                        aria-label={msg.read ? t('markUnread') : t('markRead')}
                        style={msg.read ? { borderColor: 'var(--primary)', color: 'var(--primary-ink)' } : undefined}
                      >
                        <Icon name="check" size={13} />
                      </button>
                      <button
                        type="button"
                        className="admin-icon-btn admin-icon-btn--delete"
                        onClick={() => setConfirmDeleteId(msg.id)}
                        title={t('deleteMessage')}
                        aria-label={t('deleteMessage')}
                      >
                        <Icon name="trash" size={13} />
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      <Pagination total={messages.length} page={page} pageSize={pageSize} onPage={setPage} onPageSize={(s) => { setPageSize(s); setPage(1); }} />

      {confirmDeleteId && (
        <ConfirmDialog
          message={t('deleteMessageConfirm')}
          onConfirm={() => handleDelete(confirmDeleteId)}
          onCancel={() => setConfirmDeleteId(null)}
        />
      )}
      {confirmAssign && (
        <ConfirmDialog
          message={`Vols assignar la propietat de «${confirmAssign.space.title}» a ${confirmAssign.user.email}? Això li permetrà editar i administrar l'espai.`}
          onConfirm={handleConfirmAssignOwner}
          onCancel={() => setConfirmAssign(null)}
        />
      )}
    </div>
  );
}

/* ── Pagination ──────────────────────────────────────────────────────────── */

const PAGE_SIZES = [25, 50, 75, 100] as const;

function Pagination({ total, page, pageSize, onPage, onPageSize }: {
  total: number;
  page: number;
  pageSize: number;
  onPage: (p: number) => void;
  onPageSize: (size: number) => void;
}) {
  const totalPages = Math.ceil(total / pageSize);
  if (total === 0) return null;
  const from = Math.min((page - 1) * pageSize + 1, total);
  const to = Math.min(page * pageSize, total);
  return (
    <div className="admin-pagination">
      <span className="admin-pagination__info">{from}–{to} de {total}</span>
      <button type="button" className="admin-pagination__btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>‹</button>
      <span className="admin-pagination__pages">{page} / {totalPages}</span>
      <button type="button" className="admin-pagination__btn" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>›</button>
      <select
        className="admin-pagination__size"
        value={pageSize}
        onChange={e => { onPageSize(Number(e.target.value)); onPage(1); }}
      >
        {PAGE_SIZES.map(s => <option key={s} value={s}>{s} / pàg.</option>)}
      </select>
    </div>
  );
}

/* ── Main dashboard ──────────────────────────────────────────────────────── */

export function AdminDashboard({ spaces: initialSpaces, initialEditId, mainAdminEmail }: { spaces: Space[]; initialEditId?: string; mainAdminEmail?: string }) {
  const t = useTranslations('admin');
  const tFilter = useTranslations('filter');
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [spaces, setSpacesOptimistic] = useOptimistic(
    initialSpaces,
    (_state: Space[], updater: (s: Space[]) => Space[]) => updater(_state),
  );

  const [activeTab, setActiveTab] = useState<'spaces' | 'users' | 'messages' | 'analytics'>('spaces');
  const [usersCount, setUsersCount] = useState<number | null>(null);
  const [msgCounts, setMsgCounts] = useState<{ unread: number; total: number } | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingSpace, setEditingSpace] = useState<Space | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [filterUsers, setFilterUsers] = useState<AdminUser[]>([]);
  const [spacesPage, setSpacesPage] = useState(1);
  const [spacesPageSize, setSpacesPageSize] = useState(25);
  type SortCol = 'title' | 'createdAt' | 'city' | 'price' | 'rating' | 'type' | 'status';
  const [sortCol, setSortCol] = useState<SortCol>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const selectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getUsersAction().then(({ data }) => setFilterUsers(data));
  }, []);

  useEffect(() => { setSpacesPage(1); }, [statusFilter, typeFilter, featuredOnly, ownerFilter, searchQuery, sortCol, sortDir]);

  useEffect(() => {
    if (!initialEditId) return;
    const space = initialSpaces.find(s => s.id === initialEditId);
    if (space) setEditingSpace(space);
  }, [initialEditId, initialSpaces]);

  const counts = {
    all: initialSpaces.length,
    active: initialSpaces.filter(s => s.status === 'active').length,
    paused: initialSpaces.filter(s => s.status === 'paused').length,
    removed: initialSpaces.filter(s => s.status === 'removed').length,
    pending: initialSpaces.filter(s => s.status === 'pending').length,
  };

  const featured = initialSpaces.filter(s => s.isFeatured).length;
  const filtered = spaces.filter(s => {
    if (statusFilter !== 'all' && s.status !== statusFilter) return false;
    if (typeFilter !== 'all' && s.type !== typeFilter) return false;
    if (featuredOnly && !s.isFeatured) return false;
    if (ownerFilter === 'none' && s.ownerId) return false;
    if (ownerFilter !== 'all' && ownerFilter !== 'none' && s.ownerId !== ownerFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return [s.title, s.address, s.neighborhood, s.city, s.description]
        .some(f => f?.toLowerCase().includes(q));
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    let av: string | number | null | undefined;
    let bv: string | number | null | undefined;
    switch (sortCol) {
      case 'title': av = a.title; bv = b.title; break;
      case 'createdAt': av = a.createdAt; bv = b.createdAt; break;
      case 'city': av = a.city; bv = b.city; break;
      case 'price': av = a.priceCents; bv = b.priceCents; break;
      case 'rating': av = a.rating; bv = b.rating; break;
      case 'type': av = a.type; bv = b.type; break;
      case 'status': av = a.status; bv = b.status; break;
    }
    if (av == null) return 1;
    if (bv == null) return -1;
    const cmp = typeof av === 'number' && typeof bv === 'number'
      ? av - bv
      : String(av).localeCompare(String(bv), 'ca');
    return sortDir === 'asc' ? cmp : -cmp;
  });

  function handleSort(col: SortCol) {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortCol(col); setSortDir(col === 'createdAt' ? 'desc' : 'asc'); }
  }
  function sortArrow(col: SortCol) {
    if (sortCol !== col) return <span className="admin-sort-idle">⇅</span>;
    return <span className="admin-sort-active">{sortDir === 'asc' ? '▲' : '▼'}</span>;
  }

  const pagedSpaces = sorted.slice((spacesPage - 1) * spacesPageSize, spacesPage * spacesPageSize);
  const allFilteredSelected = filtered.length > 0 && filtered.every(s => selectedIds.has(s.id));
  const someSelected = selectedIds.size > 0;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected && !allFilteredSelected;
    }
  }, [someSelected, allFilteredSelected]);

  function toggleSelect(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelectedIds(allFilteredSelected ? new Set() : new Set(filtered.map(s => s.id)));
  }

  function handleBulkStatus(status: 'active' | 'paused') {
    const ids = [...selectedIds];
    startTransition(async () => {
      setSpacesOptimistic(prev => prev.map(s => ids.includes(s.id) ? { ...s, status } : s));
      await bulkSetStatusAction(ids, status);
      setSelectedIds(new Set());
      router.refresh();
    });
  }

  function handleBulkDelete() {
    const ids = [...selectedIds];
    setBulkDeleteConfirm(false);
    startTransition(async () => {
      setSpacesOptimistic(prev => prev.filter(s => !ids.includes(s.id)));
      await bulkDeleteAction(ids);
      setSelectedIds(new Set());
      router.refresh();
    });
  }

  function handleToggleStatus(space: Space) {
    const next = space.status === 'active' ? 'paused' : 'active';
    startTransition(async () => {
      setSpacesOptimistic(prev => prev.map(s => s.id === space.id ? { ...s, status: next } : s));
      await setStatusAction(space.id, next);
      router.refresh();
    });
  }

  function handleToggleFeatured(space: Space) {
    const next = !space.isFeatured;
    startTransition(async () => {
      setSpacesOptimistic(prev => prev.map(s => s.id === space.id ? { ...s, isFeatured: next } : s));
      await setFeaturedAction(space.id, next);
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    setDeletingId(null);
    startTransition(async () => {
      setSpacesOptimistic(prev => prev.filter(s => s.id !== id));
      await deleteSpaceAction(id);
      router.refresh();
    });
  }

  const SB = 'http://127.0.0.1:54323/project/default';

  return (
    <div className="admin-dashboard">
      {/* Tabs */}
      <div className="admin-tabs-row">
        <div className="admin-tabs">
          <button
            type="button"
            className={`admin-tab${activeTab === 'spaces' ? ' admin-tab--active' : ''}`}
            onClick={() => setActiveTab('spaces')}
          >
            <Icon name="list" size={15} />
            {t('tabSpaces')}
            <span className="admin-tab__count">{initialSpaces.length}</span>
          </button>
          <button
            type="button"
            className={`admin-tab${activeTab === 'users' ? ' admin-tab--active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <Icon name="user" size={15} />
            {t('tabUsers')}
            <span className="admin-tab__count">{usersCount ?? '…'}</span>
          </button>
          <button
            type="button"
            className={`admin-tab${activeTab === 'messages' ? ' admin-tab--active' : ''}`}
            onClick={() => setActiveTab('messages')}
          >
            <Icon name="mail" size={15} />
            {t('tabMessages')}
            {msgCounts && (
              <span className="admin-tab__count">
                {msgCounts.unread > 0 ? `${msgCounts.unread}/${msgCounts.total}` : msgCounts.total}
              </span>
            )}
          </button>
          <button
            type="button"
            className={`admin-tab${activeTab === 'analytics' ? ' admin-tab--active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            <Icon name="globe" size={15} />
            {t('tabAnalytics')}
          </button>
        </div>
      </div>

      {activeTab === 'analytics' && (
        <div style={{ padding: '2rem 0', maxWidth: 680 }}>
          {process.env.NODE_ENV === 'development' && (
            <a href={`${SB}/logs/explorer`} target="_blank" rel="noopener noreferrer" className="admin-supabase-link">
              ↗ Supabase Logs
            </a>
          )}
          <p style={{ marginBottom: '1.5rem', color: 'var(--ink-soft)' }}>
            {t('analyticsDescription')}
          </p>
          <div style={{ display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap' }}>
            <a
              href="https://dash.cloudflare.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="admin-action-btn"
            >
              {t('analyticsCloudflare')} ↗
            </a>
            <a
              href="https://analytics.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="admin-action-btn"
            >
              {t('analyticsGoogle')} ↗
            </a>
            <a
              href="https://tagmanager.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="admin-action-btn"
            >
              {t('analyticsGtm')} ↗
            </a>
            <a
              href="https://search.google.com/search-console"
              target="_blank"
              rel="noopener noreferrer"
              className="admin-action-btn"
            >
              {t('analyticsSearchConsole')} ↗
            </a>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <>
          {process.env.NODE_ENV === 'development' && (
            <a href={`${SB}/auth/users`} target="_blank" rel="noopener noreferrer" className="admin-supabase-link">
              ↗ Supabase Auth → Users
            </a>
          )}
          <UsersTab
            onCountChange={setUsersCount}
            mainAdminEmail={mainAdminEmail}
            onViewUserSpaces={(userId) => {
              setOwnerFilter(userId);
              setActiveTab('spaces');
            }}
          />
        </>
      )}
      {activeTab === 'messages' && (
        <>
          {process.env.NODE_ENV === 'development' && (
            <a href={`${SB}/editor?schema=public&table=messages`} target="_blank" rel="noopener noreferrer" className="admin-supabase-link">
              ↗ Supabase → messages
            </a>
          )}
          <MessagesTab
            spaces={spaces}
            onEditSpace={(space) => setEditingSpace(space)}
            onOwnerAssigned={(spaceId, ownerId) => {
              startTransition(() => {
                setSpacesOptimistic(prev =>
                  prev.map(s => (s.id === spaceId ? { ...s, ownerId } : s)),
                );
              });
              router.refresh();
            }}
            onCountChange={setMsgCounts}
          />
        </>
      )}

      {activeTab === 'spaces' && <>
      <div className="admin-spaces-header">
        {process.env.NODE_ENV === 'development' && (
          <a href={`${SB}/editor?schema=public&table=spaces`} target="_blank" rel="noopener noreferrer" className="admin-supabase-link">
            ↗ Supabase → spaces
          </a>
        )}
        <a href={`/${locale}/admin/imports/new`} className="admin-action-btn admin-action-btn--import">
          + Importar espais
        </a>
      </div>
      {/* Stats */}
      <div className="admin-stats">
        <div className="admin-stat">
          <span className="admin-stat__value">{counts.all}</span>
          <span className="admin-stat__label">{t('statsTotal')}</span>
        </div>
        <div className="admin-stat admin-stat--active">
          <span className="admin-stat__value">{counts.active}</span>
          <span className="admin-stat__label">{t('statsActive')}</span>
        </div>
        <div className="admin-stat admin-stat--paused">
          <span className="admin-stat__value">{counts.paused}</span>
          <span className="admin-stat__label">{t('statsPaused')}</span>
        </div>
        <div className="admin-stat admin-stat--removed">
          <span className="admin-stat__value">{counts.removed}</span>
          <span className="admin-stat__label">{t('statsRemoved')}</span>
        </div>
        {counts.pending > 0 && (
          <div className="admin-stat admin-stat--pending">
            <span className="admin-stat__value">{counts.pending}</span>
            <span className="admin-stat__label">{t('statsPending')}</span>
          </div>
        )}
        <div className="admin-stat admin-stat--featured">
          <span className="admin-stat__value">{featured}</span>
          <span className="admin-stat__label">{t('statsFeatured')}</span>
        </div>
      </div>

      {/* Search + owner filter */}
      <div className="admin-search-wrap">
        <Icon name="search" size={16} />
        <input
          type="search"
          className="admin-search-input"
          placeholder={t('searchPlaceholder')}
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
        <select
          className="admin-owner-select"
          value={ownerFilter}
          onChange={e => { setOwnerFilter(e.target.value); setSelectedIds(new Set()); }}
        >
          <option value="all">Tots els propietaris</option>
          <option value="none">Sense propietari</option>
          {filterUsers.map(u => (
            <option key={u.id} value={u.id}>
              {u.displayName ? `${u.displayName} · ${u.email}` : u.email}
            </option>
          ))}
        </select>
      </div>

      {/* Filter tabs — status */}
      <div className="admin-filter-bar">
        {(['all', 'active', 'paused', 'removed', 'pending'] as StatusFilter[]).map(f => (
          <button key={f} type="button"
            className={`admin-filter-tab${statusFilter === f ? ' admin-filter-tab--active' : ''}`}
            onClick={() => setStatusFilter(f)}>
            {t(`filter_${f}` as Parameters<typeof t>[0])}
            <span className="admin-filter-tab__count">{counts[f]}</span>
          </button>
        ))}
      </div>

      {/* Filter row — type + featured */}
      <div className="admin-filter-bar admin-filter-bar--types">
        {(['all', 'storage', 'workspace', 'garden', 'room', 'parking'] as TypeFilter[]).map(type => (
          <button key={type} type="button"
            className={`admin-filter-tab${typeFilter === type ? ' admin-filter-tab--active' : ''}`}
            data-type={type !== 'all' ? type : undefined}
            onClick={() => setTypeFilter(type)}>
            {type === 'all' ? t('filter_all') : (
              <><Icon name={type} size={13} />{tFilter(type)}</>
            )}
          </button>
        ))}
        <button type="button"
          className={`admin-filter-tab admin-filter-tab--featured${featuredOnly ? ' admin-filter-tab--active' : ''}`}
          onClick={() => setFeaturedOnly(v => !v)}>
          <Icon name="flag" size={13} /> {t('statsFeatured')}
        </button>
      </div>

      {/* Bulk action bar */}
      {someSelected && (
        <div className="admin-bulk-bar">
          <span className="admin-bulk-bar__count">{selectedIds.size} espais seleccionats</span>
          <button type="button" className="admin-action-btn" onClick={() => handleBulkStatus('active')} disabled={isPending}>
            Activar
          </button>
          <button type="button" className="admin-action-btn" onClick={() => handleBulkStatus('paused')} disabled={isPending}>
            Pausar
          </button>
          <button type="button" className="admin-action-btn admin-action-btn--delete" onClick={() => setBulkDeleteConfirm(true)} disabled={isPending}>
            Eliminar
          </button>
          <button type="button" className="admin-action-btn" onClick={() => setSelectedIds(new Set())} style={{ marginLeft: 'auto' }}>
            Cancel·lar
          </button>
        </div>
      )}

      {/* Table */}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th className="admin-cell--cb">
                <input type="checkbox" ref={selectAllRef} checked={allFilteredSelected} onChange={toggleSelectAll} />
              </th>
              <th className="admin-th--sort" onClick={() => handleSort('title')}>{t('colTitle')} {sortArrow('title')}</th>
              <th className="admin-cell--center"><Icon name="user" size={13} /></th>
              <th className="admin-th--sort admin-cell--center" onClick={() => handleSort('type')}>{sortArrow('type')}</th>
              <th className="admin-th--sort admin-cell--center" onClick={() => handleSort('status')}>{sortArrow('status')}</th>
              <th className="admin-th--sort" onClick={() => handleSort('city')}>{t('colLocation')} {sortArrow('city')}</th>
              <th className="admin-th--sort" onClick={() => handleSort('price')}>{t('colPrice')} {sortArrow('price')}</th>
              <th className="admin-th--sort admin-cell--center" onClick={() => handleSort('rating')}>★ {sortArrow('rating')}</th>
              <th className="admin-cell--center"><Icon name="flag" size={13} /></th>
              <th className="admin-th--sort" onClick={() => handleSort('createdAt')}>Data {sortArrow('createdAt')}</th>
              <th style={{ textAlign: 'right' }}>{t('colActions')}</th>
            </tr>
          </thead>
          <tbody>
            {pagedSpaces.map(space => (
              <tr key={space.id} className={`admin-row admin-row--${space.status}${selectedIds.has(space.id) ? ' admin-row--selected' : ''}`}>
                <td className="admin-cell--cb">
                  <input type="checkbox" checked={selectedIds.has(space.id)} onChange={() => toggleSelect(space.id)} />
                </td>
                <td className="admin-cell admin-cell--title">
                  <a href={`/espai/${space.slug}`} target="_blank" rel="noopener noreferrer"
                    className="admin-space-link">
                    {space.title}
                  </a>
                </td>
                <td className="admin-cell--center" title={space.ownerId ?? 'Sense propietari'}>
                  {space.ownerId
                    ? <Icon name="user" size={15} style={{ color: 'var(--success)' }} />
                    : <Icon name="userOff" size={15} style={{ color: 'var(--ink-mute)' }} />}
                </td>
                <td><TypeBadge type={space.type} /></td>
                <td><StatusBadge status={space.status} /></td>
                <td className="admin-cell--location">
                  <span>{space.neighborhood}</span>
                  <span className="admin-cell--city">{space.city}</span>
                </td>
                <td>{formatPrice(space.priceCents, space.priceUnit)}</td>
                <td className="admin-cell--center">
                  {space.rating > 0
                    ? <span className="admin-rating">★ {space.rating.toFixed(1)}</span>
                    : <span className="admin-rating admin-rating--none">—</span>}
                </td>
                <td className="admin-cell--center">
                  <button type="button"
                    className={`admin-featured-btn${space.isFeatured ? ' admin-featured-btn--on' : ''}`}
                    onClick={() => handleToggleFeatured(space)} disabled={isPending}
                    title={space.isFeatured ? t('unfeature') : t('feature')}>
                    <Icon name="flag" size={14} />
                  </button>
                </td>
                <td className="admin-cell--date">
                  {space.createdAt ? new Date(space.createdAt).toLocaleDateString('ca-ES', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—'}
                </td>
                <td>
                  <div className="admin-actions">
                    <button type="button" className="admin-icon-btn"
                      onClick={() => handleToggleStatus(space)} disabled={isPending}
                      title={space.status === 'active' ? t('pauseSpace') : t('activateSpace')}>
                      <Icon name={space.status === 'active' ? 'pause' : 'play'} size={13} />
                    </button>
                    <button type="button" className="admin-icon-btn"
                      onClick={() => setEditingSpace(space)} disabled={isPending}
                      title={t('edit')}>
                      <Icon name="pencil" size={13} />
                    </button>
                    <button type="button" className="admin-icon-btn admin-icon-btn--delete"
                      onClick={() => setDeletingId(space.id)} disabled={isPending}
                      title={t('delete')}>
                      <Icon name="trash" size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="admin-empty">{t('empty')}</p>}
      </div>
      <Pagination total={filtered.length} page={spacesPage} pageSize={spacesPageSize} onPage={setSpacesPage} onPageSize={(s) => { setSpacesPageSize(s); setSpacesPage(1); }} />

      {editingSpace && (
        <EditModal
          space={editingSpace}
          onClose={() => setEditingSpace(null)}
          onSuccess={() => router.refresh()}
        />
      )}

      {deletingId && (
        <ConfirmDialog
          message={t('deleteConfirm')}
          onConfirm={() => handleDelete(deletingId)}
          onCancel={() => setDeletingId(null)}
        />
      )}

      {bulkDeleteConfirm && (
        <ConfirmDialog
          message={`Eliminar ${selectedIds.size} espais? Aquesta acció no es pot desfer.`}
          onConfirm={handleBulkDelete}
          onCancel={() => setBulkDeleteConfirm(false)}
        />
      )}
      </>}
    </div>
  );
}
