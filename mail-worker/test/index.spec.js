import { afterEach, describe, expect, it, vi } from 'vitest';
import { email } from '../src/email/email';
import { settingConst } from '../src/const/entity-const';
import accountService from '../src/service/account-service';
import emailService from '../src/service/email-service';
import settingService from '../src/service/setting-service';

afterEach(() => vi.restoreAllMocks());

describe('incoming email', () => {
	it.each([
		['UTF-8', [new Uint8Array([0xe4]), new Uint8Array([0xbd, 0xa0])], '\u4f60'],
		['ISO-8859-1', [new Uint8Array([0x63, 0x61, 0x66, 0xe9])], 'caf\u00e9']
	])('preserves a %s message body', async (charset, bodyChunks, expectedText) => {
		vi.spyOn(settingService, 'query').mockResolvedValue({ receive: settingConst.receive.OPEN });
		vi.spyOn(accountService, 'selectByEmailIncludeDel').mockResolvedValue(undefined);
		const receive = vi.spyOn(emailService, 'receive').mockResolvedValue({ emailId: 1 });
		vi.spyOn(emailService, 'completeReceive').mockResolvedValue({ emailId: 1 });

		const headers = new TextEncoder().encode([
			'From: sender@example.com',
			'To: recipient@example.com',
			'Subject: Encoding test',
			'MIME-Version: 1.0',
			`Content-Type: text/plain; charset=${charset}`,
			'Content-Transfer-Encoding: 8bit',
			'',
			''
		].join('\r\n'));
		const raw = new ReadableStream({
			start(controller) {
				controller.enqueue(headers);
				for (const chunk of bodyChunks) {
					controller.enqueue(chunk);
				}
				controller.close();
			}
		});
		const message = { raw, to: 'recipient@example.com', setReject: vi.fn() };

		await email(message, {});

		expect(message.setReject).not.toHaveBeenCalled();
		expect(receive).toHaveBeenCalledOnce();
		expect(receive.mock.calls[0][1].text.trim()).toBe(expectedText);
	});
});
