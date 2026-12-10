
import {
  Bot,
  Lightbulb,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

import type { ExecutiveSummary } from '@/lib/types';

interface AIExecutiveSummaryProps {
  data: ExecutiveSummary | null;
  loading?: boolean;
  error?: string | null;
}

export default function AIExecutiveSummary({
  data,
  loading = false,
  error = null,
}: AIExecutiveSummaryProps) {
  const hasData = data !== null;

  return (
    <section className="ai-summary-card">
      <div className="ai-summary-header">
        <div className="ai-summary-heading">
          <div className="ai-summary-icon">
            <Bot size={21} />
          </div>

          <div>
            <h2 className="ai-summary-title">
              Ringkasan AI
            </h2>
            <p className="ai-summary-description">
              Analisis dan rekomendasi bisnis Bakso Lintang
            </p>
          </div>
        </div>

        <span className="ai-summary-status">
          {loading
            ? hasData
              ? 'Memperbarui...'
              : 'Memuat Analisis'
            : hasData
              ? 'Data tersedia'
              : error
                ? 'Gagal Memuat'
                : 'Menunggu Analisis'}
        </span>
      </div>

      {hasData ? (
        <div className="ai-summary-content">
          {error && (
            <p
              className="ai-summary-empty-text"
              role="status"
            >
              Pembaruan gagal. Menampilkan ringkasan sebelumnya.
            </p>
          )}

          <div className="ai-summary-highlight">
            <div className="ai-summary-highlight-title">
              <Sparkles size={17} />
              <h3>{data.headline}</h3>
            </div>

            <p className="ai-summary-highlight-text">
              {data.content}
            </p>
          </div>

          {data.actionItems?.length > 0 && (
            <div>
              <h3 className="ai-summary-action-title">
                <Lightbulb size={17} />
                Rekomendasi Tindakan
              </h3>

              <ul className="ai-summary-action-list">
                {data.actionItems.map((item, index) => (
                  <li
                    key={index}
                    className="ai-summary-action-item"
                  >
                    <TrendingUp
                      size={16}
                      className="ai-summary-action-icon"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="ai-summary-empty">
          <Sparkles
            size={30}
            className="ai-summary-empty-icon"
          />

          <h3 className="ai-summary-empty-title">
            {loading
              ? 'Memuat Ringkasan AI'
              : error
                ? 'Ringkasan AI Tidak Tersedia'
                : 'Belum Ada Ringkasan AI'}
          </h3>

          <p className="ai-summary-empty-text">
            {loading
              ? 'Sedang mengambil ringkasan bisnis dan rekomendasi. Mohon tunggu.'
              : error
                ? 'Ringkasan AI belum berhasil dimuat. Silakan coba kembali nanti.'
                : 'Ringkasan bisnis dan rekomendasi otomatis akan muncul setelah data penjualan, stok, dan hasil proyeksi tersedia.'}
          </p>
        </div>
      )}
    </section>
  );
}
