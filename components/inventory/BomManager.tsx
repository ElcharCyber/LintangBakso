'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { InventoryItem } from '@/lib/types';
import { isModeledSarimaxMenu } from '@/lib/constants';
import { getMenuCategory, getMenuCategoryLabel } from '@/lib/menu-categories';
import { saveMenuIngredients } from '@/lib/services/menu-ingredients.service';
import { recalculateShoppingList } from '@/lib/services/shopping.service';
import {
  readStoredForecastHorizon,
  writeSyncedShoppingHorizon,
} from '@/lib/forecast-horizon';

export interface BomMenuOption {
  id: string;
  name: string;
}

export interface BomRecipeRow {
  menuId: string;
  ingredientId: string;
  quantityPerPortion: number;
}

interface BomManagerProps {
  ingredients: InventoryItem[];
  menus: BomMenuOption[];
  recipeRows: BomRecipeRow[];
  onSuccess?: () => void;
}

type BomFilterTab = 'has_bom' | 'no_bom' | 'routine' | 'all';

interface DraftRecipeItem {
  ingredientId: string;
  ingredientName: string;
  quantityPerPortion: number;
  quantityInput: string;
  unitStock: string;
  unitPurchase: string;
}

export default function BomManager({
  ingredients,
  menus,
  recipeRows,
  onSuccess,
}: BomManagerProps) {
  const ingredientSelectRef = useRef<HTMLSelectElement | null>(null);
  const ingredientQtyRef = useRef<HTMLInputElement | null>(null);
  const menuSelectRef = useRef<HTMLSelectElement | null>(null);
  const manualMenuInputRef = useRef<HTMLInputElement | null>(null);

  const ingredientById = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const item of ingredients) {
      map.set(item.id, item);
    }
    return map;
  }, [ingredients]);

  // Bangun daftar BOM lengkap per menu dari menus + recipe_items
  const menuBomEntries = useMemo(() => {
    const recipesByMenuId = new Map<string, DraftRecipeItem[]>();

    for (const row of recipeRows) {
      const qty = Number(row.quantityPerPortion) || 0;
      if (qty <= 0) continue;
      const ingredient = ingredientById.get(row.ingredientId);
      if (!ingredient) continue;

      const list = recipesByMenuId.get(row.menuId) ?? [];
      list.push({
        ingredientId: ingredient.id,
        ingredientName: ingredient.name,
        quantityPerPortion: qty,
        quantityInput: String(qty),
        unitStock: ingredient.unitStock,
        unitPurchase: ingredient.unitPurchase,
      });
      recipesByMenuId.set(row.menuId, list);
    }

    return menus
      .map((menu) => {
        const items = (recipesByMenuId.get(menu.id) ?? []).sort((a, b) =>
          a.ingredientName.localeCompare(b.ingredientName, 'id-ID'),
        );
        return {
          menuId: menu.id,
          menuName: menu.name,
          categoryLabel: getMenuCategoryLabel(getMenuCategory(menu.name)),
          isRoutine: isModeledSarimaxMenu(menu.name),
          items,
          hasBom: items.length > 0,
        };
      })
      .sort((a, b) => {
        if (a.hasBom !== b.hasBom) return a.hasBom ? -1 : 1;
        if (a.isRoutine !== b.isRoutine) return a.isRoutine ? -1 : 1;
        return a.menuName.localeCompare(b.menuName, 'id-ID');
      });
  }, [menus, recipeRows, ingredientById]);

  const stats = useMemo(() => {
    const withBom = menuBomEntries.filter((entry) => entry.hasBom);
    const withoutBom = menuBomEntries.filter((entry) => !entry.hasBom);
    const routineWithBom = withBom.filter((entry) => entry.isRoutine).length;
    const totalRoutine = menuBomEntries.filter((entry) => entry.isRoutine).length;
    const totalRelations = withBom.reduce(
      (sum, entry) => sum + entry.items.length,
      0,
    );

    return {
      totalMenus: menuBomEntries.length,
      withBomCount: withBom.length,
      withoutBomCount: withoutBom.length,
      routineWithBom,
      totalRoutine,
      totalRelations,
    };
  }, [menuBomEntries]);

  const [filterTab, setFilterTab] = useState<BomFilterTab>('has_bom');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedMenuIds, setExpandedMenuIds] = useState<Record<string, boolean>>(
    {},
  );

  const toggleExpandIngredients = (menuId: string) => {
    setExpandedMenuIds((prev) => ({
      ...prev,
      [menuId]: !prev[menuId],
    }));
  };

  // State modal Input / Edit BOM (tampil di tengah layar)
  const [isEditorModalOpen, setIsEditorModalOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'create' | 'edit'>('create');
  const [menuInputMode, setMenuInputMode] = useState<'select' | 'manual'>(
    'select',
  );
  const [selectedMenuId, setSelectedMenuId] = useState('');
  const [manualMenuName, setManualMenuName] = useState('');
  const [draftItems, setDraftItems] = useState<DraftRecipeItem[]>([]);
  const [newIngredientId, setNewIngredientId] = useState('');
  const [newIngredientQty, setNewIngredientQty] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [addBarError, setAddBarError] = useState('');
  const [formError, setFormError] = useState('');
  const [bannerMessage, setBannerMessage] = useState('');

  // State konfirmasi hapus BOM menu
  const [deleteTarget, setDeleteTarget] = useState<{
    menuId: string;
    menuName: string;
    itemCount: number;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!isEditorModalOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        setIsEditorModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditorModalOpen, isSaving]);

  const selectedMenuEntry = useMemo(
    () =>
      menuBomEntries.find((entry) => entry.menuId === selectedMenuId) ?? null,
    [menuBomEntries, selectedMenuId],
  );

  const normalizedManualName = manualMenuName.trim();
  const matchedExistingManualMenu = useMemo(() => {
    if (menuInputMode !== 'manual' || !normalizedManualName) return null;
    const key = normalizedManualName.toLowerCase();
    return (
      menuBomEntries.find(
        (entry) => entry.menuName.trim().toLowerCase() === key,
      ) ?? null
    );
  }, [menuInputMode, normalizedManualName, menuBomEntries]);

  const activeTargetMenuName =
    menuInputMode === 'manual'
      ? normalizedManualName
      : selectedMenuEntry?.menuName ?? '';
  const hasActiveMenuTarget = activeTargetMenuName.length > 0;

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return menuBomEntries.filter((entry) => {
      if (filterTab === 'has_bom' && !entry.hasBom) return false;
      if (filterTab === 'no_bom' && entry.hasBom) return false;
      if (filterTab === 'routine' && !entry.isRoutine) return false;

      if (!query) return true;
      if (entry.menuName.toLowerCase().includes(query)) return true;
      if (entry.categoryLabel.toLowerCase().includes(query)) return true;
      return entry.items.some((item) =>
        item.ingredientName.toLowerCase().includes(query),
      );
    });
  }, [menuBomEntries, filterTab, searchQuery]);

  const routineMenuOptions = useMemo(
    () =>
      menuBomEntries
        .filter((entry) => entry.isRoutine)
        .sort((a, b) => a.menuName.localeCompare(b.menuName, 'id-ID')),
    [menuBomEntries],
  );

  const otherMenuOptions = useMemo(
    () =>
      menuBomEntries
        .filter((entry) => !entry.isRoutine)
        .sort((a, b) => a.menuName.localeCompare(b.menuName, 'id-ID')),
    [menuBomEntries],
  );

  const availableIngredientsToAdd = useMemo(() => {
    const usedIds = new Set(draftItems.map((item) => item.ingredientId));
    return ingredients
      .filter((ing) => !usedIds.has(ing.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'id-ID'));
  }, [ingredients, draftItems]);

  const selectedMasterIngredient = useMemo(
    () => ingredients.find((ing) => ing.id === newIngredientId) ?? null,
    [ingredients, newIngredientId],
  );

  const loadMenuIntoForm = (menuId: string, openModal = false) => {
    setMenuInputMode('select');
    setManualMenuName('');
    setSelectedMenuId(menuId);
    setNewIngredientId('');
    setNewIngredientQty('');
    setAddBarError('');
    setFormError('');

    const entry = menuBomEntries.find((item) => item.menuId === menuId);
    setDraftItems(entry ? entry.items.map((item) => ({ ...item })) : []);

    if (openModal) {
      setEditorMode(entry?.hasBom ? 'edit' : 'create');
      setIsEditorModalOpen(true);
    }
  };

  const handleSwitchMenuMode = (mode: 'select' | 'manual') => {
    setMenuInputMode(mode);
    setAddBarError('');
    setFormError('');
    setNewIngredientId('');
    setNewIngredientQty('');
    if (mode === 'manual') {
      setSelectedMenuId('');
      setDraftItems([]);
    } else {
      setManualMenuName('');
      setDraftItems([]);
    }
  };

  const handleStartNewBom = () => {
    setEditorMode('create');
    setAddBarError('');
    setFormError('');
    setNewIngredientId('');
    setNewIngredientQty('');

    const firstMissingRoutine = menuBomEntries.find(
      (entry) => entry.isRoutine && !entry.hasBom,
    );
    const firstMissingAny = menuBomEntries.find((entry) => !entry.hasBom);
    const defaultTarget = firstMissingRoutine ?? firstMissingAny;

    if (defaultTarget) {
      setMenuInputMode('select');
      setManualMenuName('');
      setSelectedMenuId(defaultTarget.menuId);
      setDraftItems([]);
    } else {
      setMenuInputMode('manual');
      setSelectedMenuId('');
      setManualMenuName('');
      setDraftItems([]);
    }

    setIsEditorModalOpen(true);
  };

  const handleCloseEditorModal = () => {
    if (isSaving) return;
    setIsEditorModalOpen(false);
    setAddBarError('');
    setFormError('');
  };

  const handleAddDraftIngredient = () => {
    setAddBarError('');
    setFormError('');

    if (!hasActiveMenuTarget) {
      setAddBarError(
        menuInputMode === 'manual'
          ? 'Tulis nama menu terlebih dahulu sebelum menambahkan bahan.'
          : 'Pilih menu terlebih dahulu sebelum menambahkan bahan.',
      );
      if (menuInputMode === 'manual') {
        manualMenuInputRef.current?.focus();
      } else {
        menuSelectRef.current?.focus();
      }
      return;
    }

    if (!newIngredientId) {
      setAddBarError('Pilih bahan baku terlebih dahulu dari daftar di sebelah kiri.');
      ingredientSelectRef.current?.focus();
      return;
    }

    const parsedQty = Number(newIngredientQty.replace(',', '.'));
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setAddBarError('Isi takaran per porsi terlebih dahulu (angka lebih dari 0).');
      ingredientQtyRef.current?.focus();
      return;
    }

    const master = ingredientById.get(newIngredientId);
    if (!master) {
      setAddBarError('Bahan baku tidak ditemukan di master Stok.');
      return;
    }

    setDraftItems((prev) => [
      ...prev,
      {
        ingredientId: master.id,
        ingredientName: master.name,
        quantityPerPortion: parsedQty,
        quantityInput: String(parsedQty),
        unitStock: master.unitStock,
        unitPurchase: master.unitPurchase,
      },
    ]);
    setNewIngredientId('');
    setNewIngredientQty('');
    ingredientSelectRef.current?.focus();
  };

  const handleDraftQtyChange = (ingredientId: string, rawValue: string) => {
    const parsed = Number(rawValue.replace(',', '.'));
    setDraftItems((prev) =>
      prev.map((item) =>
        item.ingredientId === ingredientId
          ? {
              ...item,
              quantityInput: rawValue,
              quantityPerPortion:
                rawValue.trim() !== '' && Number.isFinite(parsed) && parsed >= 0
                  ? parsed
                  : 0,
            }
          : item,
      ),
    );
  };

  const handleRemoveDraftItem = (ingredientId: string) => {
    setDraftItems((prev) =>
      prev.filter((item) => item.ingredientId !== ingredientId),
    );
  };

  const handleSaveBom = async (event: React.FormEvent) => {
    event.preventDefault();
    setAddBarError('');
    setFormError('');

    if (!hasActiveMenuTarget) {
      setFormError(
        menuInputMode === 'manual'
          ? 'Tulis nama menu baru yang akan diatur resep BOM-nya.'
          : 'Pilih menu yang akan diatur resep BOM-nya.',
      );
      return;
    }

    if (draftItems.length === 0) {
      setFormError(
        'Tambahkan minimal 1 bahan baku ke dalam resep. Jika ingin menghapus resep menu ini, gunakan tombol Hapus di Daftar BOM.',
      );
      return;
    }

    const invalidRow = draftItems.find(
      (item) =>
        !Number.isFinite(item.quantityPerPortion) ||
        item.quantityPerPortion <= 0,
    );
    if (invalidRow) {
      setFormError(
        `Takaran untuk "${invalidRow.ingredientName}" harus lebih dari 0.`,
      );
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveMenuIngredients(
        activeTargetMenuName,
        draftItems.map((item) => ({
          ingredientId: item.ingredientId,
          quantityPerPortion: item.quantityPerPortion,
        })),
      );

      const horizon = readStoredForecastHorizon(1);
      try {
        await recalculateShoppingList(horizon);
        writeSyncedShoppingHorizon(horizon);
        setBannerMessage(
          `Resep BOM "${saved.menuName}" (${draftItems.length} bahan) berhasil disimpan & Smart Belanja otomatis diperbarui.`,
        );
      } catch {
        setBannerMessage(
          `Resep BOM "${saved.menuName}" (${draftItems.length} bahan) berhasil disimpan.`,
        );
      }

      setIsEditorModalOpen(false);
      onSuccess?.();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Gagal menyimpan resep BOM menu.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDeleteBom = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      await saveMenuIngredients(deleteTarget.menuName, []);
      const horizon = readStoredForecastHorizon(1);
      try {
        await recalculateShoppingList(horizon);
        writeSyncedShoppingHorizon(horizon);
      } catch {
        // Abaikan jika smart belanja belum punya data proyeksi
      }

      if (selectedMenuId === deleteTarget.menuId) {
        setDraftItems([]);
      }

      setBannerMessage(
        `Resep BOM untuk "${deleteTarget.menuName}" berhasil dihapus.`,
      );
      setDeleteTarget(null);
      onSuccess?.();
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : 'Gagal menghapus resep BOM menu.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="inventory-content">
      {/* KPI Ringkasan BOM */}
      <section className="inventory-status-grid">
        <article className="inventory-status-card">
          <div className="inventory-status-top">
            <p>Sudah Ada BOM</p>
            <span className="inventory-status-indicator safe" />
          </div>
          <p className="inventory-status-number safe">{stats.withBomCount}</p>
          <p className="inventory-status-caption">
            {stats.routineWithBom} dari {stats.totalRoutine} menu utama
          </p>
        </article>

        <article className="inventory-status-card">
          <div className="inventory-status-top">
            <p>Belum Ada BOM</p>
            <span className="inventory-status-indicator warning" />
          </div>
          <p className="inventory-status-number warning">
            {stats.withoutBomCount}
          </p>
          <p className="inventory-status-caption">
            Dari {stats.totalMenus} total menu terdaftar
          </p>
        </article>

        <article className="inventory-status-card">
          <div className="inventory-status-top">
            <p>Komposisi Bahan Aktif</p>
            <span className="inventory-status-indicator safe" />
          </div>
          <p className="inventory-status-number safe">
            {stats.totalRelations}
          </p>
          <p className="inventory-status-caption">
            Terhubung otomatis ke Smart Belanja
          </p>
        </article>
      </section>

      {/* Daftar Resep Menu (BOM) */}
      <section className="inventory-panel">
        <div className="inventory-panel-heading inventory-panel-heading--row">
          <div>
            <h2>Daftar Resep Menu (BOM)</h2>
            <p>
              Pantau seluruh menu yang sudah memiliki rumus takaran bahan baku
              per porsi.
            </p>
          </div>

          <button
            type="button"
            className="forecast-filter-button"
            onClick={handleStartNewBom}
          >
            <Plus size={15} />
            Input BOM Baru
          </button>
        </div>

        {bannerMessage && (
          <div className="bom-success-banner" role="status">
            <span>{bannerMessage}</span>
            <button
              type="button"
              className="bom-banner-close"
              aria-label="Tutup notifikasi"
              onClick={() => setBannerMessage('')}
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="bom-manager-toolbar">
          <div className="bom-filter-pills" role="tablist" aria-label="Filter daftar BOM">
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'has_bom'}
              className={`bom-filter-pill ${
                filterTab === 'has_bom' ? 'bom-filter-pill--active' : ''
              }`}
              onClick={() => setFilterTab('has_bom')}
            >
              Sudah Ada BOM ({stats.withBomCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'no_bom'}
              className={`bom-filter-pill ${
                filterTab === 'no_bom' ? 'bom-filter-pill--active' : ''
              }`}
              onClick={() => setFilterTab('no_bom')}
            >
              Belum Ada BOM ({stats.withoutBomCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'routine'}
              className={`bom-filter-pill ${
                filterTab === 'routine' ? 'bom-filter-pill--active' : ''
              }`}
              onClick={() => setFilterTab('routine')}
            >
              25 Menu Utama ({stats.totalRoutine})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'all'}
              className={`bom-filter-pill ${
                filterTab === 'all' ? 'bom-filter-pill--active' : ''
              }`}
              onClick={() => setFilterTab('all')}
            >
              Semua Menu ({stats.totalMenus})
            </button>
          </div>

          <label className="bom-search-box">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              placeholder="Cari menu atau bahan baku..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>
        </div>

        <div className="inventory-table-wrapper inventory-table-wrapper--scroll15 bom-table-wrapper">
          <table className="inventory-table bom-list-table">
            <thead>
              <tr>
                <th className="bom-col-menu">Menu</th>
                <th className="bom-col-status">Status</th>
                <th className="bom-col-ingredients">Komposisi Bahan (per Porsi)</th>
                <th className="bom-col-actions text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.length > 0 ? (
                filteredEntries.map((entry) => {
                  const isExpanded = Boolean(expandedMenuIds[entry.menuId]);
                  const maxVisible = 5;
                  const hasHidden = entry.items.length > maxVisible;
                  const visibleItems =
                    hasHidden && !isExpanded
                      ? entry.items.slice(0, maxVisible)
                      : entry.items;
                  const hiddenCount = entry.items.length - maxVisible;

                  return (
                    <tr
                      key={entry.menuId}
                      className={
                        selectedMenuId === entry.menuId
                          ? 'bom-row--selected'
                          : undefined
                      }
                    >
                      <td className="bom-col-menu">
                        <div className="bom-menu-cell">
                          <span className="bom-menu-title">
                            {entry.menuName}
                          </span>
                          <div className="bom-menu-meta">
                            <span className="bom-category-text">
                              {entry.categoryLabel}
                            </span>
                            {entry.isRoutine && (
                              <span className="bom-routine-badge">
                                Menu Utama
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="bom-col-status">
                        <span
                          className={`bom-status-pill ${
                            entry.hasBom
                              ? 'bom-status-pill--ready'
                              : 'bom-status-pill--empty'
                          }`}
                        >
                          {entry.hasBom
                            ? `${entry.items.length} bahan`
                            : 'Belum diatur'}
                        </span>
                      </td>

                      <td className="bom-col-ingredients">
                        {entry.hasBom ? (
                          <div className="bom-ingredient-tags">
                            {visibleItems.map((item) => (
                              <span
                                key={item.ingredientId}
                                className="bom-ingredient-tag"
                              >
                                <span className="bom-ingredient-tag-name">
                                  {item.ingredientName}
                                </span>
                                <span className="bom-ingredient-tag-qty">
                                  {item.quantityPerPortion.toLocaleString(
                                    'id-ID',
                                  )}{' '}
                                  {item.unitStock}
                                </span>
                              </span>
                            ))}
                            {hasHidden && (
                              <button
                                type="button"
                                className="bom-more-toggle"
                                onClick={() =>
                                  toggleExpandIngredients(entry.menuId)
                                }
                              >
                                {isExpanded
                                  ? 'Tampilkan lebih sedikit'
                                  : `+${hiddenCount} bahan lainnya`}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="bom-empty-inline">
                            Belum ada takaran bahan baku
                          </span>
                        )}
                      </td>

                      <td className="bom-col-actions text-right">
                        <div className="bom-row-actions">
                          <button
                            type="button"
                            className={`bom-action-edit ${
                              !entry.hasBom ? 'bom-action-edit--create' : ''
                            }`}
                            onClick={() => loadMenuIntoForm(entry.menuId, true)}
                          >
                            <Pencil size={13} />
                            <span>{entry.hasBom ? 'Edit' : 'Buat BOM'}</span>
                          </button>

                          {entry.hasBom && (
                            <button
                              type="button"
                              className="bom-action-delete"
                              aria-label={`Hapus BOM ${entry.menuName}`}
                              title={`Hapus resep BOM ${entry.menuName}`}
                              onClick={() => {
                                setDeleteError('');
                                setDeleteTarget({
                                  menuId: entry.menuId,
                                  menuName: entry.menuName,
                                  itemCount: entry.items.length,
                                });
                              }}
                            >
                              <Trash2 size={13} />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="inventory-table-empty">
                    {searchQuery.trim()
                      ? `Tidak ada menu atau bahan yang cocok dengan "${searchQuery}".`
                      : filterTab === 'has_bom'
                        ? 'Belum ada menu yang memiliki resep BOM. Gunakan form di bawah untuk mulai menambahkan.'
                        : 'Tidak ada data menu pada filter ini.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tengah: Input / Edit Resep BOM */}
      {isEditorModalOpen && (
        <div
          className="profile-dialog-overlay bom-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bom-editor-modal-title"
          onClick={handleCloseEditorModal}
        >
          <div
            className="bom-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="bom-modal-header">
              <div>
                <h3 id="bom-editor-modal-title">
                  {editorMode === 'edit' && hasActiveMenuTarget
                    ? `Edit Resep BOM — ${activeTargetMenuName}`
                    : hasActiveMenuTarget
                      ? `Input Resep BOM — ${activeTargetMenuName}`
                      : 'Input Resep Menu (BOM) Baru'}
                </h3>
                <p>
                  Atur komposisi bahan baku dan takaran per porsi. Perubahan
                  langsung terhubung ke Smart Belanja.
                </p>
              </div>

              <button
                type="button"
                className="bom-modal-close"
                aria-label="Tutup jendela editor BOM"
                disabled={isSaving}
                onClick={handleCloseEditorModal}
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(event) => void handleSaveBom(event)}
              className="bom-modal-form"
            >
              <div className="bom-modal-body">
                <div className="bom-menu-select-row">
                  <div className="bom-menu-mode-row">
                    <label
                      htmlFor={
                        menuInputMode === 'manual'
                          ? 'bom-menu-manual-input'
                          : 'bom-menu-select'
                      }
                      className="bom-field-label"
                    >
                      {menuInputMode === 'manual'
                        ? 'Nama Menu Baru'
                        : 'Pilih Menu'}
                    </label>

                    <div
                      className="bom-mode-toggle"
                      role="tablist"
                      aria-label="Mode pilih menu"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={menuInputMode === 'select'}
                        className={`bom-mode-btn ${
                          menuInputMode === 'select'
                            ? 'bom-mode-btn--active'
                            : ''
                        }`}
                        onClick={() => handleSwitchMenuMode('select')}
                      >
                        Pilih dari Daftar
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={menuInputMode === 'manual'}
                        className={`bom-mode-btn ${
                          menuInputMode === 'manual'
                            ? 'bom-mode-btn--active'
                            : ''
                        }`}
                        onClick={() => handleSwitchMenuMode('manual')}
                      >
                        + Tulis Menu Baru
                      </button>
                    </div>
                  </div>

                  {menuInputMode === 'select' ? (
                    <select
                      ref={menuSelectRef}
                      id="bom-menu-select"
                      className="bom-menu-select"
                      value={selectedMenuId}
                      onChange={(event) => {
                        setAddBarError('');
                        loadMenuIntoForm(event.target.value, false);
                      }}
                    >
                      <option value="">
                        -- Pilih menu yang ingin diatur BOM-nya --
                      </option>
                      {routineMenuOptions.length > 0 && (
                        <optgroup label="25 Menu Utama (Proyeksi Demand)">
                          {routineMenuOptions.map((entry) => (
                            <option key={entry.menuId} value={entry.menuId}>
                              {entry.menuName}{' '}
                              {entry.hasBom
                                ? `(Sudah ada ${entry.items.length} bahan)`
                                : '(Belum ada BOM)'}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {otherMenuOptions.length > 0 && (
                        <optgroup label="Menu Lainnya">
                          {otherMenuOptions.map((entry) => (
                            <option key={entry.menuId} value={entry.menuId}>
                              {entry.menuName}{' '}
                              {entry.hasBom
                                ? `(Sudah ada ${entry.items.length} bahan)`
                                : '(Belum ada BOM)'}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  ) : (
                    <>
                      <input
                        ref={manualMenuInputRef}
                        id="bom-menu-manual-input"
                        type="text"
                        className="bom-menu-input"
                        placeholder="Contoh: Bakso Iga Spesial, Es Cincau, Mie Yamin..."
                        value={manualMenuName}
                        onChange={(event) => {
                          setManualMenuName(event.target.value);
                          setAddBarError('');
                          setFormError('');
                        }}
                      />
                      {normalizedManualName && (
                        <p className="bom-field-hint">
                          {matchedExistingManualMenu
                            ? `Menu "${matchedExistingManualMenu.menuName}" sudah terdaftar — menyimpan akan memperbarui resep BOM menu tersebut.`
                            : `Menu baru "${normalizedManualName}" akan otomatis ditambahkan ke master menu saat disimpan.`}
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* Tambah Bahan ke Resep */}
                <div className="bom-add-bar">
                  <select
                    ref={ingredientSelectRef}
                    aria-label="Pilih bahan baku untuk resep"
                    className="bom-add-select"
                    value={newIngredientId}
                    disabled={!hasActiveMenuTarget}
                    onChange={(event) => {
                      setNewIngredientId(event.target.value);
                      setAddBarError('');
                    }}
                  >
                    <option value="">
                      {!hasActiveMenuTarget
                        ? menuInputMode === 'manual'
                          ? 'Tulis nama menu terlebih dahulu...'
                          : 'Pilih menu terlebih dahulu...'
                        : availableIngredientsToAdd.length > 0
                          ? 'Pilih bahan baku dari master Stok...'
                          : 'Semua bahan baku sudah masuk ke resep ini'}
                    </option>
                    {availableIngredientsToAdd.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name} ({ing.unitStock})
                      </option>
                    ))}
                  </select>

                  <div className="bom-add-qty-group">
                    <input
                      ref={ingredientQtyRef}
                      type="number"
                      min="0.01"
                      step="any"
                      placeholder="Takaran"
                      aria-label="Takaran per porsi"
                      className="bom-add-qty-input"
                      disabled={!hasActiveMenuTarget}
                      value={newIngredientQty}
                      onChange={(event) => {
                        setNewIngredientQty(event.target.value);
                        setAddBarError('');
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          handleAddDraftIngredient();
                        }
                      }}
                    />
                    {selectedMasterIngredient && (
                      <span className="bom-add-unit">
                        {selectedMasterIngredient.unitStock}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="forecast-secondary-button"
                    onClick={handleAddDraftIngredient}
                  >
                    <Plus size={15} />
                    Tambah Bahan
                  </button>
                </div>

                {addBarError && (
                  <p className="inventory-message error" role="alert">
                    {addBarError}
                  </p>
                )}

                {/* Tabel Komposisi Draft di dalam Modal */}
                <div className="bom-modal-table-wrap">
                  <table className="inventory-table bom-modal-table">
                    <thead>
                      <tr>
                        <th>Bahan Baku</th>
                        <th className="text-right">Takaran per Porsi</th>
                        <th>Satuan Beli</th>
                        <th className="text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draftItems.length > 0 ? (
                        draftItems.map((item) => (
                          <tr key={item.ingredientId}>
                            <td className="inventory-table-name">
                              {item.ingredientName}
                            </td>
                            <td className="text-right">
                              <div className="bom-qty-input-wrap">
                                <input
                                  type="number"
                                  min="0.01"
                                  step="any"
                                  aria-label={`Takaran ${item.ingredientName}`}
                                  className="bom-qty-input"
                                  value={item.quantityInput}
                                  onChange={(event) =>
                                    handleDraftQtyChange(
                                      item.ingredientId,
                                      event.target.value,
                                    )
                                  }
                                />
                                <span className="bom-unit-muted">
                                  {item.unitStock}
                                </span>
                              </div>
                            </td>
                            <td>{item.unitPurchase}</td>
                            <td className="text-right">
                              <button
                                type="button"
                                className="bom-action-delete"
                                aria-label={`Hapus ${item.ingredientName}`}
                                onClick={() =>
                                  handleRemoveDraftItem(item.ingredientId)
                                }
                              >
                                <Trash2 size={13} />
                                <span>Hapus</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="inventory-table-empty">
                            {hasActiveMenuTarget ? (
                              <>
                                Belum ada bahan di resep{' '}
                                <strong>{activeTargetMenuName}</strong>. Pilih
                                bahan baku & isi takaran di atas, lalu klik{' '}
                                <strong>+ Tambah Bahan</strong>.
                              </>
                            ) : (
                              'Pilih atau tulis nama menu terlebih dahulu untuk mulai menyusun resep.'
                            )}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {formError && (
                  <p className="inventory-message error" role="alert">
                    {formError}
                  </p>
                )}
              </div>

              <div className="bom-modal-footer">
                <span className="dashboard-badge">
                  <UtensilsCrossed size={13} />
                  {draftItems.length} bahan dalam resep
                </span>

                <div className="bom-modal-footer-actions">
                  <button
                    type="button"
                    className="forecast-secondary-button"
                    disabled={isSaving}
                    onClick={handleCloseEditorModal}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="forecast-filter-button"
                    disabled={
                      isSaving ||
                      !hasActiveMenuTarget ||
                      draftItems.length === 0
                    }
                  >
                    <Check size={15} />
                    {isSaving ? 'Menyimpan...' : 'Simpan Resep BOM'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus BOM */}
      {deleteTarget && (
        <div
          className="profile-dialog-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-bom-title"
          onClick={() => {
            if (!isDeleting) setDeleteTarget(null);
          }}
        >
          <div
            className="profile-dialog"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="delete-bom-title">Konfirmasi Hapus Resep (BOM)</h3>
            <p>
              Apakah Anda yakin ingin menghapus seluruh resep BOM ({deleteTarget.itemCount}{' '}
              bahan baku) untuk menu <strong>{deleteTarget.menuName}</strong>?
              Kebutuhan Smart Belanja akan otomatis dihitung ulang.
            </p>
            {deleteError && (
              <p className="inventory-message error">{deleteError}</p>
            )}
            <div className="confirm-dialog-actions">
              <button
                type="button"
                className="forecast-secondary-button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="danger-solid-button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDeleteBom()}
              >
                <Trash2 size={15} />
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Resep'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
