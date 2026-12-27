import { useState } from 'react';
import { Link } from 'react-router';
import { Empty, Loading, PageHead, Pager, SearchBox } from '../components/ui';
import { query } from '../lib/api';
import { phoneText, rupees } from '../lib/format';
import { useDelayed, useLoad } from '../lib/hooks';
import type { CustomerRow, Page } from '../lib/types';

export function Customers() {
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const q = useDelayed(text);
  const { data, error, reload } = useLoad<Page<CustomerRow>>(`/plots/customers${query({ q, page })}`);
  return (
    <div className="stack">
      <PageHead en="Customers" ur="خریدار" />
      <SearchBox value={text} onChange={(value) => { setText(value); setPage(1); }} placeholder="Name, phone, CNIC or plot code" />
      {error || !data ? <Loading error={error} retry={reload} /> : data.items.length ? (
        <>
          <div className="cards">
            {data.items.map((customer) => (
              <Link key={customer.id} className="card" to={`/customers/${customer.id}`}>
                <span className="name-lg">{customer.name}</span>
                <span className="muted">{customer.fatherName && <>s/o <bdi>{customer.fatherName}</bdi> · </>}{phoneText(customer.phone)}</span>
                <span className="between">
                  <b>{customer.plots.join(', ')}</b>
                  <span className="num"><span className="muted">Left</span> <b>{rupees(customer.remainingAmount)}</b></span>
                </span>
              </Link>
            ))}
          </div>
          <Pager page={data.page} pages={data.pages} onChange={setPage} />
        </>
      ) : (
        <Empty>{q ? 'Nothing found' : 'No customers yet. They are added when you sell a plot.'}</Empty>
      )}
    </div>
  );
}
