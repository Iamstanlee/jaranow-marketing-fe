import {isoDay} from './format';
import {onTeamOn} from './payments';
import {monthPay} from './salary';
import type {Attendance, Payout, RosterEntry, Staff} from './types';

export const PAYROLL_HEADER = ['Account Name', 'Account Number', 'Amount', 'Bank'];
export const NUBAN = /^\d{10}$/;

export type PayrollLine = { person: Staff; amount: number };
export type Payroll = { ready: PayrollLine[]; noAccount: PayrollLine[]; total: number };

export function payroll(month: Date, staff: Staff[], attendance: Attendance[], roster: RosterEntry[], payouts: Payout[], today = new Date()): Payroll {
    const lines = staff.filter(p => onTeamOn(p, isoDay(month)) && p.attendantPay !== 'share')
        .map(person => ({person, amount: Math.round(monthPay(person, month, staff, attendance, roster, payouts, today).balance)}))
        .filter(l => l.amount > 0);
    const banked = (p: Staff) => !!p.account && NUBAN.test(p.account.number) && !!p.account.bank;
    const ready = lines.filter(l => banked(l.person));
    return {ready, noAccount: lines.filter(l => !banked(l.person)), total: ready.reduce((sum, l) => sum + l.amount, 0)};
}

export const payrollRows = (lines: PayrollLine[]) =>
    lines.map(({person, amount}) => [person.account!.name || person.name, person.account!.number, amount, person.account!.bank]);
