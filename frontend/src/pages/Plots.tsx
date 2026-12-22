import { useState } from 'react';
import { Link } from 'react-router';
import {
  Dialog, Empty, FormError, Icon, Label, Loading, NumberField, PageHead, Pager, ProgressBar, SearchBox, Segments, SelectField, SubmitButton, TextField,
} from '../components/ui';
import { api, query } from '../lib/api';
import { plotName, rupees } from '../lib/format';
import { useDelayed, useLoad, useSave } from '../lib/hooks';
import { useSession } from '../lib/session';
import type { PlotPage, PlotRow, PlotType } from '../lib/types';

type Show = '' | 'sold' | 'late' | 'available';

export function Plots() {
  const { isOwner, toast } = useSession();
  const [text, setText] = useState('');
  const [phase, setPhase] = useState<'' | '1' | '2'>('');
  const [show, setShow] = useState<Show>('');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const q = useDelayed(text);
  const { data, error, reload } = useLoad<PlotPage>(`/plots/list${query({ q, phase, show, page })}`);
  const first = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(1); };

  const remove = async (plot: PlotRow) => {
    try {
      await api.delete(`/plots/list/${plot.id}`);
      toast(`${plot.code} removed`);
    } catch (failure) {
      toast((failure as Error).message);
    }
    void reload();
  };

  return (
    <div className="stack">
      <PageHead en="Plots" ur="پلاٹ">
        <button className="btn" onClick={() => setAdding(true)}><Label en="Add plots" ur="پلاٹ ڈالیں" /></button>
        <Link className="btn primary" to="/plots/sell"><Icon name="plus" /><Label en="Sell a plot" ur="پلاٹ بیچیں" /></Link>
      </PageHead>
      <SearchBox value={text} onChange={first(setText)} placeholder="Plot code, customer or phone" />
      <Segments value={phase} onChange={first(setPhase)} options={[{ value: '', label: 'Both phases' }, { value: '1', label: 'Phase 1' }, { value: '2', label: 'Phase 2' }]} />
      <Segments
        value={show} onChange={first(setShow)}
        options={[
          { value: '', label: 'All', count: data?.counts.all },
          { value: 'sold', label: 'Sold', count: data?.counts.sold },
          { value: 'late', label: 'Late', count: data?.counts.late },
          { value: 'available', label: 'Available', count: data?.counts.available },
        ]}
      />
      {error || !data ? <Loading error={error} retry={reload} /> : (
        <>
          {data.items.length ? (
            <div className="cards">{data.items.map((plot) => <PlotCard key={plot.id} plot={plot} onRemove={isOwner ? remove : undefined} />)}</div>
          ) : (
            <Empty>{q || phase || show ? 'Nothing found' : 'No plots yet. Sell a plot and it appears here.'}</Empty>
          )}
          <Pager page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
      {adding && <AddPlots onClose={() => setAdding(false)} onAdded={(message) => { setAdding(false); toast(message); void reload(); }} />}
    </div>
  );
}

function PlotCard({ plot, onRemove }: { plot: PlotRow; onRemove?: (plot: PlotRow) => void }) {
  const details = <div className="muted">{plotName(plot)}{plot.area && ` · ${plot.area}`}</div>;
  if (!plot.sale) {
    return (
      <div className="card">
        <div className="between"><span className="code">{plot.code}</span><span className="chip blue">Available</span></div>
        {details}
        <div className="between">
          <Link to="/plots/sell" state={{ phase: String(plot.phase), type: plot.type, plotNo: plot.plotNo, area: plot.area ?? '', actualPrice: String(plot.price ?? '') }}>Sell this plot</Link>
          {onRemove && <button className="link red" onClick={() => onRemove(plot)}>Remove</button>}
        </div>
      </div>
    );
  }
  const { progress, customer, id } = plot.sale;
  return (
    <Link className="card" to={`/sales/${id}`}>
      <div className="between">
        <span className="code">{plot.code}</span>
        {progress.remainingAmount === 0 && !progress.pendingAmount ? <span className="chip green">Fully paid</span>
          : progress.overdueCount > 0 ? <span className="chip red">{progress.overdueCount} late</span>
          : <span className="chip">Sold</span>}
      </div>
      <div className="name-lg">{customer.name}</div>
      {details}
      <ProgressBar progress={progress} />
      <div className="between">
        <span><b>{progress.paidCount} / {progress.installmentCount}</b> paid{progress.pendingCount > 0 && <span className="amber"> +{progress.pendingCount} pending</span>}</span>
        <span className="num"><span className="muted">Left</span> <b>{rupees(progress.remainingAmount)}</b></span>
      </div>
    </Link>
  );
}

function AddPlots({ onClose, onAdded }: { onClose: () => void; onAdded: (message: string) => void }) {
  const [phase, setPhase] = useState<'1' | '2'>('1');
  const [type, setType] = useState<PlotType>('plot');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [area, setArea] = useState('');
  const [price, setPrice] = useState('');
  const { saving, error, save } = useSave();
  return (
    <Dialog en="Add plots" ur="پلاٹ ڈالیں" onClose={onClose}>
      <p className="muted">Optional. A plot is also added by itself when you sell it.</p>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void save(async () => {
            const result = await api.post<{ added: number; alreadyThere: number }>('/plots/list', {
              phase: Number(phase), type, from, to, area, price: price ? Number(price) : undefined,
            });
            onAdded(`${result.added} added${result.alreadyThere ? `, ${result.alreadyThere} were already there` : ''}`);
          });
        }}
      >
        <div className="fields">
          <SelectField en="Town phase" ur="فیز" value={phase} onChange={setPhase} options={[['1', 'Phase 1'], ['2', 'Phase 2']]} />
          <SelectField en="Type" ur="قسم" value={type} onChange={setType} options={[['plot', 'Plot'], ['shop', 'Shop']]} />
          <TextField en="Number" ur="نمبر" value={from} onChange={setFrom} required />
          <TextField en="Up to number (optional)" ur="کہاں تک" value={to} onChange={setTo} inputMode="numeric" hint="For many at once, like 1 to 50" />
          <TextField en="Area (optional)" ur="رقبہ" value={area} onChange={setArea} />
          <NumberField en="Price (optional)" ur="قیمت" value={price} onChange={setPrice} />
        </div>
        <FormError message={error} />
        <SubmitButton saving={saving} en="Add" ur="شامل کریں" />
      </form>
    </Dialog>
  );
}
