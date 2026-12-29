import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';
import { cutsApi, CutBatchSizeSummary } from '../services/api';
import { useToast } from '../hooks/use-toast';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

interface Props {
  cutId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}

const DeleteCutBatchesDialog: React.FC<Props> = ({ cutId, open, onOpenChange, onDeleted }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [sizes, setSizes] = useState<CutBatchSizeSummary[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const errorText = (err: any, fallback: string) => {
    const detail = err.response?.data?.detail;
    return typeof detail === 'string' ? detail : fallback;
  };

  const loadSizes = async () => {
    setSelectedIds([]);
    setConfirming(false);
    setSizes([]);
    setLoading(true);
    try {
      setSizes(await cutsApi.getCutBatchSummary(cutId));
    } catch (err: any) {
      setError(errorText(err, t('cutDetailsPage.deleteBatchesLoadFailed')));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setError(null);
      loadSizes();
    }
  }, [open, cutId]);

  const selected = sizes.filter(size => selectedIds.includes(size.size_id));
  const batchCount = selected.reduce((sum, size) => sum + size.batch_count, 0);
  const pieceCount = selected.reduce((sum, size) => sum + size.total_pieces, 0);
  const progressedCount = selected.reduce((sum, size) => sum + size.progressed_count, 0);
  const allSelected = sizes.length > 0 && selected.length === sizes.length;

  const toggleSize = (sizeId: number, checked: boolean) =>
    setSelectedIds(prev => (checked ? [...prev, sizeId] : prev.filter(id => id !== sizeId)));

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      const result = await cutsApi.deleteCutBatches(cutId, selectedIds, batchCount);
      toast({
        title: t('cutDetailsPage.batchesDeleted'),
        description: t('cutDetailsPage.batchesDeletedDesc', { total: result.deleted_count }),
      });
      onOpenChange(false);
      onDeleted();
    } catch (err: any) {
      setError(errorText(err, t('cutDetailsPage.deleteBatchesFailed')));
      await loadSizes();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => !deleting && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {confirming ? t('cutDetailsPage.confirmDeleteBatches') : t('cutDetailsPage.deleteBatches')}
          </DialogTitle>
          <DialogDescription>
            {confirming
              ? t('cutDetailsPage.confirmDeleteBatchesDesc', {
                  batches: batchCount,
                  pieces: pieceCount,
                  sizes: selected.map(size => size.size_value).join(', '),
                  cutId,
                })
              : t('cutDetailsPage.deleteBatchesDesc')}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <p role="alert" className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-800">
            {error}
          </p>
        )}

        {loading && <RefreshCw className="w-6 h-6 animate-spin text-gray-400 mx-auto" />}

        {!loading && !error && sizes.length === 0 && (
          <p className="text-sm text-gray-600">{t('cutDetailsPage.noLinkedBatches')}</p>
        )}

        {!confirming && sizes.length > 0 && (
          <div className="border rounded-lg divide-y max-h-80 overflow-y-auto">
            <label className="flex items-center gap-3 p-3 bg-gray-50 font-medium cursor-pointer">
              <Checkbox
                checked={allSelected}
                onCheckedChange={checked =>
                  setSelectedIds(checked === true ? sizes.map(size => size.size_id) : [])
                }
              />
              {t('cutDetailsPage.selectAllSizes')}
            </label>
            {sizes.map(size => (
              <label key={size.size_id} className="flex items-center gap-3 p-3 cursor-pointer">
                <Checkbox
                  checked={selectedIds.includes(size.size_id)}
                  onCheckedChange={checked => toggleSize(size.size_id, checked === true)}
                />
                <span className="font-medium">{size.size_value}</span>
                <span className="ms-auto text-sm text-gray-600">
                  {t('cutDetailsPage.sizeBatchSummary', {
                    batches: size.batch_count,
                    pieces: size.total_pieces,
                  })}
                </span>
              </label>
            ))}
          </div>
        )}

        {progressedCount > 0 && (
          <p className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            {t('cutDetailsPage.progressedBatchesWarning', { total: progressedCount })}
          </p>
        )}

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            disabled={deleting}
            onClick={() => (confirming ? setConfirming(false) : onOpenChange(false))}
          >
            {confirming ? t('common.back') : t('common.cancel')}
          </Button>
          <Button
            variant="destructive"
            disabled={loading || deleting || batchCount === 0}
            onClick={() => {
              if (confirming) {
                handleDelete();
              } else {
                setError(null);
                setConfirming(true);
              }
            }}
          >
            {deleting ? (
              <RefreshCw className="w-4 h-4 me-2 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4 me-2" />
            )}
            {confirming ? t('cutDetailsPage.confirmDelete') : t('common.delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteCutBatchesDialog;
