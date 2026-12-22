import type { CustomerDetails } from '../lib/types';
import { cnicText, phoneText } from '../lib/format';
import { TextField } from './ui';

export interface CustomerForm {
  name: string;
  fatherName: string;
  cnic: string;
  phone: string;
  address: string;
}

export const NEW_CUSTOMER: CustomerForm = { name: '', fatherName: '', cnic: '', phone: '', address: '' };

export const formOfCustomer = (customer: CustomerDetails): CustomerForm => ({
  name: customer.name,
  fatherName: customer.fatherName ?? '',
  cnic: customer.cnic ? cnicText(customer.cnic) : '',
  phone: phoneText(customer.phone),
  address: customer.address ?? '',
});

export function CustomerFields({ form, onChange }: { form: CustomerForm; onChange: (form: CustomerForm) => void }) {
  const set = (key: keyof CustomerForm) => (value: string) => onChange({ ...form, [key]: value });
  return (
    <div className="fields">
      <TextField en="Name" ur="نام" value={form.name} onChange={set('name')} required />
      <TextField en="Father's name" ur="والد کا نام" value={form.fatherName} onChange={set('fatherName')} />
      <TextField en="CNIC" ur="شناختی کارڈ" value={form.cnic} onChange={set('cnic')} inputMode="numeric" placeholder="33100-1234567-1" />
      <TextField en="Phone" ur="فون" type="tel" value={form.phone} onChange={set('phone')} placeholder="0300-1234567" required />
      <TextField en="Address" ur="پتہ" value={form.address} onChange={set('address')} />
    </div>
  );
}
