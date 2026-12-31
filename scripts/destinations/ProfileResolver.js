/**
 * Save-time destination profile resolver for the background runtime.
 */

import {
  AccountGatedDestinationEntitlementProvider,
  DESTINATION_PROFILE_ERRORS,
  DESTINATION_PROFILE_STORAGE_KEYS,
  ensureMigratedDefaultProfile,
  LocalDestinationProfileRepository,
} from './ProfileStore.js';

export class ProfileResolver {
  constructor(options = {}) {
    this.repository =
      options.repository ||
      new LocalDestinationProfileRepository({ chromeStorage: options.chromeStorage });
    this.entitlementProvider =
      options.entitlementProvider || new AccountGatedDestinationEntitlementProvider();
  }

  async ensureMigratedDefaultProfile() {
    return await ensureMigratedDefaultProfile(this.repository);
  }

  async getDestinationEntitlement() {
    return await this.entitlementProvider.getDestinationEntitlement();
  }

  // 僅供舊版未決操作辨識目標。一般 profile 正規化後不再攜帶 Worker 欄位。
  async resolveLegacyTarget(targetId) {
    const state = await this.repository.getRawState();
    const profiles = state[DESTINATION_PROFILE_STORAGE_KEYS.PROFILES];
    if (!targetId || !Array.isArray(profiles)) {
      return null;
    }
    const matches = profiles.filter(profile => profile?.managedProfileId === targetId);
    return matches.length === 1 ? matches[0].id || null : null;
  }

  async resolveProfileForSave(profileId) {
    const profiles = await this.ensureMigratedDefaultProfile();
    if (profiles.length === 0) {
      throw new Error(DESTINATION_PROFILE_ERRORS.NOT_CONFIGURED);
    }

    const entitlement = await this.getDestinationEntitlement();
    const allowedProfiles = profiles.slice(0, entitlement.maxProfiles);
    if (allowedProfiles.length === 0) {
      throw new Error(DESTINATION_PROFILE_ERRORS.NOT_ALLOWED);
    }

    if (profileId) {
      const profileIndex = profiles.findIndex(profile => profile.id === profileId);
      if (profileIndex === -1) {
        throw new Error(DESTINATION_PROFILE_ERRORS.NOT_FOUND);
      }
      if (profileIndex >= entitlement.maxProfiles) {
        throw new Error(DESTINATION_PROFILE_ERRORS.NOT_ALLOWED);
      }
      return profiles[profileIndex];
    }

    const activeProfileId = await this.repository.getActiveProfileId();
    const activeProfile = allowedProfiles.find(profile => profile.id === activeProfileId);
    if (activeProfile) {
      return activeProfile;
    }

    return allowedProfiles[0];
  }
}
