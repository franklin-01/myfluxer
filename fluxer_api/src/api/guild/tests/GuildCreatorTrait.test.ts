// SPDX-License-Identifier: AGPL-3.0-or-later

import {createTestAccount, setUserACLs} from '@app/api/auth/tests/AuthTestUtils';
import {type ApiTestHarness, createApiTestHarness} from '@app/api/test/ApiTestHarness';
import {HTTP_STATUS} from '@app/api/test/TestConstants';
import {createBuilder} from '@app/api/test/TestRequestBuilder';
import {AdminACLs} from '@fluxer/constants/src/AdminACLs';
import {APIErrorCodes} from '@fluxer/constants/src/ApiErrorCodes';
import type {GuildResponse} from '@fluxer/schema/src/domains/guild/GuildResponseSchemas';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, test} from 'vitest';

const TRAIT = 'guild_creator';

describe('Guild creator trait', () => {
	let harness: ApiTestHarness;
	beforeAll(async () => {
		harness = await createApiTestHarness();
	});
	beforeEach(async () => {
		await harness.reset();
	});
	afterEach(() => {
		delete process.env.FLUXER_GUILD_CREATOR_TRAIT;
	});
	afterAll(async () => {
		await harness?.shutdown();
	});

	async function giveTrait(userId: string): Promise<void> {
		const admin = await setUserACLs(harness, await createTestAccount(harness), [
			AdminACLs.AUTHENTICATE,
			AdminACLs.USER_UPDATE_TRAITS,
		]);
		await createBuilder(harness, `${admin.token}`)
			.put(`/admin/users/${userId}/traits`)
			.body({traits: [TRAIT]})
			.expect(HTTP_STATUS.OK)
			.execute();
	}

	test('any user can create a guild when the variable is unset', async () => {
		const user = await createTestAccount(harness);
		const guild = await createBuilder<GuildResponse>(harness, user.token)
			.post('/guilds')
			.body({name: 'Guild'})
			.execute();
		expect(guild.name).toBe('Guild');
	});

	test('a user without the trait cannot create a guild when the variable is set', async () => {
		process.env.FLUXER_GUILD_CREATOR_TRAIT = TRAIT;
		const user = await createTestAccount(harness);
		await createBuilder(harness, user.token)
			.post('/guilds')
			.body({name: 'Guild'})
			.expect(HTTP_STATUS.FORBIDDEN, APIErrorCodes.MISSING_PERMISSIONS)
			.execute();
	});

	test('a user with the trait can create a guild when the variable is set', async () => {
		process.env.FLUXER_GUILD_CREATOR_TRAIT = TRAIT;
		const user = await createTestAccount(harness);
		await giveTrait(user.userId);
		const guild = await createBuilder<GuildResponse>(harness, user.token)
			.post('/guilds')
			.body({name: 'Guild'})
			.execute();
		expect(guild.name).toBe('Guild');
	});
});
