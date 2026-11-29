import {dayFrom} from './format';
import {payroll, payrollRows} from './payroll';
import type {Staff} from './types';

const person = (id: string, extra: Partial<Staff> = {}): Staff => ({
    id, name: id.toUpperCase(), phone: '', active: true, salary: 31000, joinedOn: '2026-10-01',
    createdAt: {toDate: () => new Date('2026-10-01T09:00:00')}, ...extra
});
const month = dayFrom('2026-12-01'), today = dayFrom('2026-12-01');

describe('payroll', () => {
    it('lists salaried people with an account, leaves out revenue share, and flags missing details', () => {
        const team = [
            person('cashier', {account: {name: 'Cashier Bank Name', number: '0123456789', bank: 'OPay'}}),
            person('share', {attendantPay: 'share', account: {name: 'S', number: '1111111111', bank: 'OPay'}}),
            person('nobank'),
            person('advanced', {account: {name: '', number: '2222222222', bank: 'Kuda Bank'}, advances: [{id: 'a', amount: 11000, at: dayFrom('2026-12-01').getTime() + 1}]})
        ];
        const run = payroll(month, team, [], [], [], today);
        expect(payrollRows(run.ready)).toEqual([
            ['Cashier Bank Name', '0123456789', 31000, 'OPay'],
            ['ADVANCED', '2222222222', 20000, 'Kuda Bank']
        ]);
        expect(run.noAccount.map(l => l.person.id)).toEqual(['nobank']);
        expect(run.total).toBe(51000);
    });
});
