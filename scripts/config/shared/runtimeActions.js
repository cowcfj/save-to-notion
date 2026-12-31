import { CONTENT_BRIDGE_ACTIONS } from '../runtimeActions/contentBridgeActions.js';
import { HIGHLIGHTER_ACTIONS } from '../runtimeActions/highlighterActions.js';
import { PAGE_SAVE_ACTIONS } from '../runtimeActions/pageSaveActions.js';
import { PRELOADER_ACTIONS } from '../runtimeActions/preloaderActions.js';
import { MIGRATION_ACTIONS } from '../runtimeActions/migrationActions.js';
import { DRIVE_SYNC_ACTIONS } from '../runtimeActions/driveSyncActions.js';
import { DIAGNOSTICS_ACTIONS } from '../runtimeActions/diagnosticsActions.js';
import { AUTH_ACTIONS } from '../runtimeActions/authActions.js';

/**
 * Shared runtime actions registry
 */

/**
 * @typedef {object} CheckPageStatusRequest
 * @property {'checkPageStatus'} action
 * @property {boolean} [forceRefresh]
 */

/**
 * @typedef {object} CheckPageStatusResponse
 * @property {boolean} success
 * @property {'saved'|'unsaved'|'deletion_pending'|'deleted_remote'|'unverified_saved'|'error'} [statusKind]
 * @property {boolean} [isSaved]
 * @property {boolean} [canSave]
 * @property {boolean} [canSyncHighlights]
 * @property {string} [notionPageId]
 * @property {string} [notionUrl]
 * @property {string} [title]
 * @property {string} [stableUrl]
 * @property {boolean} [deletionPending]
 * @property {boolean} [wasDeleted]
 * @property {{operationId: string, targetProfileId?: string, hasPreviousPage: boolean}} [legacyManagedSaveRecovery]
 * @property {string} [errorCode]
 * @property {string} [error]
 */

/**
 * @typedef {object} PageSaveHintRequest
 * @property {'PAGE_SAVE_HINT'} action
 * @property {boolean} isSaved
 */

/**
 * @typedef {object} PageSaveHintResponse
 * @property {boolean} [success]
 */

/**
 * @typedef {object} GetStableUrlRequest
 * @property {'GET_STABLE_URL'} action
 */

/**
 * @typedef {object} GetStableUrlResponse
 * @property {string|undefined} stableUrl
 */

/**
 * @typedef {object} SetStableUrlRequest
 * @property {'SET_STABLE_URL'} action
 * @property {string} stableUrl
 */

/**
 * @typedef {object} SetStableUrlResponse
 * @property {boolean} [success]
 * @property {string} [error]
 */

/**
 * @typedef {object} SavePageRequest
 * @property {'savePage'} action
 * @property {string} [profileId] destination profile id to save into
 * @property {boolean} [explicitProfileSelection] whether the user selected this destination in the popup
 */

/**
 * @typedef {object} RecoverLegacyManagedSaveRequest
 * @property {'recoverLegacyManagedSave'} action
 * @property {'bind'|'create'} mode
 * @property {string} stableUrl
 * @property {string} operationId
 * @property {string} [targetProfileId]
 * @property {string} profileId
 * @property {string} [notionPageUrl]
 * @property {boolean} [acknowledgeDuplicateRisk]
 */

/**
 * @typedef {object} RecoverLegacyManagedSaveResponse
 * @property {boolean} success
 * @property {boolean} [partial] true if the page exists but appending some blocks failed
 * @property {string} [notionPageId]
 * @property {string} [notionUrl]
 * @property {string} [destinationProfileId]
 * @property {string} [destinationProfileName]
 * @property {string} [errorCode]
 * @property {string} [error]
 */

/**
 * @typedef {object} SavePageResponse
 * @property {boolean} success
 * @property {'saved'|'unsaved'|'deletion_pending'|'deleted_remote'|'unverified_saved'|'error'} [statusKind]
 * @property {boolean} [isSaved]
 * @property {boolean} [canSave]
 * @property {boolean} [canSyncHighlights]
 * @property {string} [stableUrl]
 * @property {string} [url]
 * @property {string} [pageId]
 * @property {string} [notionPageId]
 * @property {string} [notionUrl]
 * @property {string} [title]
 * @property {string} [destinationProfileId]
 * @property {string} [destinationProfileName]
 * @property {string} [errorCode]
 * @property {string} [error]
 */

/**
 * @typedef {object} SavePageFromToolbarRequest
 * @property {'SAVE_PAGE_FROM_TOOLBAR'} action
 */

/**
 * @typedef {object} SavePageFromToolbarResponse
 * @property {boolean} success
 * @property {'saved'|'unsaved'|'deletion_pending'|'deleted_remote'|'unverified_saved'|'error'} [statusKind]
 * @property {boolean} [isSaved]
 * @property {boolean} [canSave]
 * @property {boolean} [canSyncHighlights]
 * @property {string} [stableUrl]
 * @property {string} [url]
 * @property {string} [pageId]
 * @property {string} [notionPageId]
 * @property {string} [notionUrl]
 * @property {string} [title]
 * @property {string} [destinationProfileId]
 * @property {string} [destinationProfileName]
 * @property {string} [errorCode]
 * @property {string} [error]
 */

/**
 * @typedef {object} SavePageFromRailRequest
 * @property {'SAVE_PAGE_FROM_RAIL'} action
 */

/**
 * @typedef {object} SavePageFromRailResponse
 * @property {boolean} success
 * @property {'saved'|'unsaved'|'deletion_pending'|'deleted_remote'|'unverified_saved'|'error'} [statusKind]
 * @property {boolean} [isSaved]
 * @property {boolean} [canSave]
 * @property {boolean} [canSyncHighlights]
 * @property {string} [stableUrl]
 * @property {string} [url]
 * @property {string} [pageId]
 * @property {string} [notionPageId]
 * @property {string} [notionUrl]
 * @property {string} [title]
 * @property {string} [destinationProfileId]
 * @property {string} [destinationProfileName]
 * @property {string} [errorCode]
 * @property {string} [error]
 */

/**
 * @typedef {object} OpenNotionPageRequest
 * @property {'openNotionPage'} action
 * @property {string} url
 */

/**
 * @typedef {object} OpenNotionPageResponse
 * @property {boolean} success
 * @property {number} [tabId]
 * @property {string} [error]
 */

/**
 * @typedef {object} CheckNotionPageExistsRequest
 * @property {'checkNotionPageExists'} action
 * @property {string} pageId
 */

/**
 * @typedef {object} CheckNotionPageExistsResponse
 * @property {boolean} success
 * @property {boolean} [exists]
 * @property {string} [error]
 */

/**
 * @typedef {object} SearchNotionRequest
 * @property {'searchNotion'} action
 * @property {string} [apiKey]
 * @property {{query?: string, filter?: object, sort?: object, page_size?: number, start_cursor?: string}} [searchParams]
 * @property {string} [query]
 * @property {object} [filter]
 * @property {object} [sort]
 * @property {number} [page_size]
 * @property {string} [start_cursor]
 */

/**
 * @typedef {object} SearchNotionResponse
 * @property {boolean} success
 * @property {object} [data]
 * @property {string} [error]
 */

const SAVE_ACTIONS = {
  CHECK_NOTION_PAGE_EXISTS: 'checkNotionPageExists',
  SEARCH_NOTION: 'searchNotion',
};

/**
 * @typedef {object} SyncHighlightsRequest
 * @property {'syncHighlights'} action
 * @property {Array<object>} highlights
 */

/**
 * @typedef {object} SyncHighlightsResponse
 * @property {boolean} success
 * @property {number} [count]
 * @property {number} [highlightCount]
 * @property {string} [message]
 * @property {boolean} [highlightsUpdated]
 * @property {string} [errorCode]
 * @property {string} [error]
 */

/**
 * @typedef {object} UpdateHighlightsRequest
 * @property {'UPDATE_HIGHLIGHTS'} action
 * @property {string} url
 * @property {Array<object>} highlights
 */

/**
 * @typedef {object} UpdateHighlightsResponse
 * @property {boolean} success
 * @property {{code?: string, message?: string}|string} [error]
 */

/**
 * @typedef {object} ClearHighlightsRequest
 * @property {'CLEAR_HIGHLIGHTS'} action
 * @property {string} [url]
 * @property {number} [tabId]
 */

/**
 * @typedef {object} ClearHighlightsResponse
 * @property {boolean} success
 * @property {number} [clearedCount]
 * @property {boolean} [visualCleared]
 * @property {{code?: string, message?: string}|string} [error]
 */

/**
 * @typedef {object} UpdateRemoteHighlightsRequest
 * @property {'updateHighlights'} action
 * @property {Array<object>} [highlights]
 */

/**
 * @typedef {object} UpdateRemoteHighlightsResponse
 * @property {boolean} success
 * @property {boolean} [highlightsUpdated]
 * @property {number} [highlightCount]
 * @property {string} [errorCode]
 * @property {string} [error]
 */

/**
 * @typedef {object} ShowToolbarRequest
 * @property {'showToolbar'} action
 * @deprecated Legacy compatibility shim. Content script now only reveals the floating rail.
 */

/**
 * @typedef {object} ShowToolbarResponse
 * @property {boolean} success
 * @property {string} [error]
 */

/**
 * @typedef {object} UserActivateShortcutRequest
 * @property {'USER_ACTIVATE_SHORTCUT'} action
 */

/**
 * @typedef {object} UserActivateShortcutResponse
 * @property {boolean} success
 * @property {object|string} [response]
 * @property {string} [error]
 */

/**
 * @typedef {object} StartHighlightRequest
 * @property {'startHighlight'} action
 */

/**
 * @typedef {object} StartHighlightResponse
 * @property {boolean} success
 * @property {string} [error]
 */

/**
 * @typedef {object} RemoveHighlightDomRequest
 * @property {'REMOVE_HIGHLIGHT_DOM'} action
 * @property {string} [highlightId]
 */

/**
 * @typedef {object} RemoveHighlightDomResponse
 * @property {boolean} success
 * @property {string} [error]
 */

/**
 * @typedef {object} ShowFloatingRailRequest
 * @property {'SHOW_FLOATING_RAIL'} action
 */

/**
 * @typedef {object} ShowFloatingRailResponse
 * @property {boolean} success
 * @property {string} [error]
 */

/**
 * @typedef {object} ActivateFloatingRailHighlightRequest
 * @property {'ACTIVATE_FLOATING_RAIL_HIGHLIGHT'} action
 * @property {boolean} [sessionOverride]
 */

/**
 * @typedef {object} ActivateFloatingRailHighlightResponse
 * @property {boolean} success
 * @property {string} [error]
 */

/**
 * @typedef {object} MigrationExecuteRequest
 * @property {'migration_execute'} action
 * @property {string} url
 */

/**
 * @typedef {object} MigrationExecuteResponse
 * @property {boolean} success
 * @property {string} [error]
 */

/**
 * @typedef {object} MigrationDeleteRequest
 * @property {'migration_delete'} action
 * @property {string} url
 */

/**
 * @typedef {object} MigrationDeleteResponse
 * @property {boolean} success
 * @property {string} [message]
 * @property {string} [error]
 */

/**
 * @typedef {object} MigrationBatchItemResult
 * @property {string} [url]
 * @property {string} [status]
 * @property {number} [count]
 * @property {string} [reason]
 */

/**
 * @typedef {object} MigrationBatchSummary
 * @property {number} success
 * @property {number} failed
 * @property {Array<MigrationBatchItemResult>} details
 */

/**
 * @typedef {object} MigrationBatchRequest
 * @property {'migration_batch'} action
 * @property {string[]} urls
 */

/**
 * @typedef {object} MigrationBatchResponse
 * @property {boolean} success
 * @property {MigrationBatchSummary} [results]
 * @property {string} [error]
 * @example
 * // Payload: { action: 'migration_batch', urls: ['https://example.com/a'] }
 * // results.success is the successful item count; response.success is the boolean envelope.
 * { success: true, results: { success: 1, failed: 0, details: [] } }
 */

/**
 * @typedef {object} MigrationBatchDeleteRequest
 * @property {'migration_batch_delete'} action
 * @property {string[]} urls
 */

/**
 * @typedef {object} MigrationBatchDeleteItemResult
 * @property {string} url
 * @property {'success'|'failed'} status
 * @property {string} [reason]
 */

/**
 * @typedef {object} MigrationBatchDeleteSummary
 * @property {number} success
 * @property {number} failed
 * @property {number} total
 * @property {Array<MigrationBatchDeleteItemResult>} details
 */

/**
 * @typedef {object} MigrationBatchDeleteResponse
 * @property {boolean} success
 * @property {MigrationBatchDeleteSummary} [results]
 * @property {string} [message]
 * @property {string} [error]
 * @example
 * // Payload: { action: 'migration_batch_delete', urls: ['https://example.com/a'] }
 * // results.success is the successful item count; response.success is the boolean envelope.
 * { success: true, results: { success: 1, failed: 0, total: 1, details: [] } }
 */

/**
 * @typedef {object} MigrationPendingItem
 * @property {string} url
 * @property {number} totalCount
 * @property {number} pendingCount
 */

/**
 * @typedef {object} MigrationFailedItem
 * @property {string} url
 * @property {number} totalCount
 * @property {number} failedCount
 */

/**
 * @typedef {object} MigrationGetPendingRequest
 * @property {'migration_get_pending'} action
 */

/**
 * @typedef {object} MigrationGetPendingResponse
 * @property {boolean} success
 * @property {Array<MigrationPendingItem>} [items]
 * @property {Array<MigrationFailedItem>} [failedItems]
 * @property {number} [totalPages]
 * @property {number} [totalPending]
 * @property {number} [totalFailed]
 * @property {string} [error]
 */

/**
 * @typedef {object} MigrationDeleteFailedRequest
 * @property {'migration_delete_failed'} action
 * @property {string} url
 */

/**
 * @typedef {object} MigrationDeleteFailedResponse
 * @property {boolean} success
 * @property {number} [deletedCount]
 * @property {string} [error]
 */

/**
 * @typedef {object} OAuthSuccessRequest
 * @property {'oauth_success'} action
 */

/**
 * @typedef {object} OAuthSuccessResponse
 * @property {boolean} [success]
 */

/**
 * @typedef {object} OAuthFailedRequest
 * @property {'oauth_failed'} action
 */

/**
 * @typedef {object} OAuthFailedResponse
 * @property {boolean} [success]
 */

/**
 * @typedef {object} RefreshOAuthTokenRequest
 * @property {'refreshOAuthToken'} action
 */

/**
 * @typedef {object} RefreshOAuthTokenResponse
 * @property {boolean} success
 * @property {string|null} [token]
 * @property {string} [error]
 */

/**
 * @typedef {object} AccountSessionUpdatedRequest
 * @property {'account_session_updated'} action
 * @property {string} userId
 * @property {string} email
 */

/**
 * @typedef {object} AccountSessionUpdatedResponse
 * @property {boolean} [success]
 */

/**
 * @typedef {object} AccountSessionClearedRequest
 * @property {'account_session_cleared'} action
 */

/**
 * @typedef {object} AccountSessionClearedResponse
 * @property {boolean} [success]
 */

/**
 * @typedef {object} DriveSyncStatusUpdatedRequest
 * @property {'DRIVE_SYNC_STATUS_UPDATED'} action
 * @property {string | null} lastKnownRemoteUpdatedAt
 * @property {string | null} lastSuccessfulUploadAt
 */

/**
 * @typedef {object} DriveSyncStatusUpdatedResponse
 * @property {boolean} [success]
 */

/**
 * @typedef {object} DriveSyncManualUploadRequest
 * @property {'DRIVE_SYNC_MANUAL_UPLOAD'} action
 * @property {boolean} [force]
 */

/**
 * @typedef {object} DriveSyncManualUploadResponse
 * @property {boolean} success
 * @property {string} [error]
 * @property {string} [errorCode]
 * @property {string | null} [remoteUpdatedAt]
 * @property {string | null} [updatedAt]
 */

/**
 * @typedef {object} DriveSyncManualDownloadRequest
 * @property {'DRIVE_SYNC_MANUAL_DOWNLOAD'} action
 */

/**
 * @typedef {object} DriveSyncManualDownloadResponse
 * @property {boolean} success
 * @property {string} [error]
 * @property {number} [writtenKeys]
 */

/**
 * @typedef {object} DriveSyncConflictRequest
 * @property {'DRIVE_SYNC_CONFLICT'} action
 * @property {'REMOTE_SNAPSHOT_NEWER'} conflictType
 * @property {string} remoteUpdatedAt
 */

/**
 * @typedef {object} DriveSyncConflictResponse
 * @property {boolean} [success]
 */

/**
 * @typedef {object} DriveSyncScheduleUpdatedRequest
 * @property {'DRIVE_SYNC_SCHEDULE_UPDATED'} action
 * @property {'off' | 'daily' | 'weekly' | 'monthly'} frequency
 */

/**
 * @typedef {object} DriveSyncScheduleUpdatedResponse
 * @property {boolean} [success]
 */

/**
 * @typedef {object} DriveSyncHistoryRestoreRequest
 * @property {'DRIVE_SYNC_HISTORY_RESTORE'} action
 * @property {string} versionId
 */

/**
 * @typedef {object} DriveSyncHistoryRestoreResponse
 * @property {boolean} success
 * @property {number} [writtenKeys]
 * @property {string} [error]
 * @property {string} [errorCode]
 */

/**
 * @typedef {object} OpenSidePanelRequest
 * @property {'OPEN_SIDE_PANEL'} action
 * @property {number} [tabId]
 */

/**
 * @typedef {object} OpenSidePanelResponse
 * @property {boolean} success
 * @property {string} [error]
 */

/**
 * @typedef {object} ExportDebugLogsRequest
 * @property {'exportDebugLogs'} action
 * @property {string} [format]
 */

/**
 * @typedef {object} ExportDebugLogsResponse
 * @property {boolean} success
 * @property {{filename?: string, content?: string, mimeType?: string, count?: number}} [data]
 * @property {string} [error]
 * @property {string} [errorType]
 */

/**
 * @typedef {object} DevLogSinkRequest
 * @property {'devLogSink'} action
 * @property {string} [level]
 * @property {string} [message]
 * @property {Array<any>} [args]
 */

/**
 * @typedef {object} DevLogSinkResponse
 * @property {boolean} success
 * @property {string} [error]
 */

/**
 * @typedef {object} DevLogSinkBatchRequest
 * @property {'devLogSinkBatch'} action
 * @property {Array<{level?: string, message?: string, args?: Array<any>}>} [logs]
 */

/**
 * @typedef {object} DevLogSinkBatchResponse
 * @property {boolean} success
 * @property {string} [error]
 */

/**
 * @typedef {object} ContentBridgeShowFloatingRailRequest
 * @property {'CONTENT_BRIDGE_SHOW_FLOATING_RAIL'} action
 */

/**
 * @typedef {object} ContentBridgeShowFloatingRailResponse
 * @property {boolean} success
 * @property {string} [error]
 */

/**
 * @typedef {object} PingRequest
 * @property {'PING'} action
 */

/**
 * @typedef {object} PingResponse
 * @property {'preloader_only'|'bundle_ready'} [status]
 * @property {boolean} [hasCache]
 * @property {boolean} [hasPreloaderCache]
 * @property {object|null} [nextRouteInfo]
 * @property {string|null} [shortlink]
 */

/**
 * @typedef {object} InitBundleRequest
 * @property {'INIT_BUNDLE'} action
 */

/**
 * @typedef {object} InitBundleResponse
 * @property {boolean} ready
 * @property {number} bufferedEvents
 */

/**
 * @typedef {object} ReplayBufferedEventsRequest
 * @property {'REPLAY_BUFFERED_EVENTS'} action
 */

/**
 * @typedef {object} ReplayBufferedEventsResponse
 * @property {Array<{type: string, timestamp: number}>} events
 */

/**
 * @typedef {object} ShowToastRequest
 * @property {'SHOW_TOAST'} action
 * @property {string} messageKey
 * @property {string} [level]
 */

/**
 * @typedef {object} ShowToastResponse
 * @property {boolean} [success]
 * @property {string} [error]
 */

const BRIDGE_ACTIONS = {
  CONTENT_BRIDGE_SHOW_FLOATING_RAIL: CONTENT_BRIDGE_ACTIONS.SHOW_FLOATING_RAIL,
};

export { DEV_LOG_SINK, DEV_LOG_SINK_BATCH } from '../runtimeActions/diagnosticsActions.js';

/**
 * @typedef {object} RuntimeActionsRegistry
 * @property {CheckPageStatusRequest['action']} CHECK_PAGE_STATUS - Request: {@link CheckPageStatusRequest}; Response: {@link CheckPageStatusResponse}
 * @property {PageSaveHintRequest['action']} PAGE_SAVE_HINT - Request: {@link PageSaveHintRequest}; Response: {@link PageSaveHintResponse}
 * @property {GetStableUrlRequest['action']} GET_STABLE_URL - Request: {@link GetStableUrlRequest}; Response: {@link GetStableUrlResponse}
 * @property {SetStableUrlRequest['action']} SET_STABLE_URL - Request: {@link SetStableUrlRequest}; Response: {@link SetStableUrlResponse}
 * @property {SavePageRequest['action']} SAVE_PAGE - Request: {@link SavePageRequest}; Response: {@link SavePageResponse}
 * @property {RecoverLegacyManagedSaveRequest['action']} RECOVER_LEGACY_MANAGED_SAVE - Request: {@link RecoverLegacyManagedSaveRequest}; Response: {@link RecoverLegacyManagedSaveResponse}
 * @property {SavePageFromToolbarRequest['action']} SAVE_PAGE_FROM_TOOLBAR - Request: {@link SavePageFromToolbarRequest}; Response: {@link SavePageFromToolbarResponse}
 * @property {SavePageFromRailRequest['action']} SAVE_PAGE_FROM_RAIL - Request: {@link SavePageFromRailRequest}; Response: {@link SavePageFromRailResponse}
 * @property {OpenNotionPageRequest['action']} OPEN_NOTION_PAGE - Request: {@link OpenNotionPageRequest}; Response: {@link OpenNotionPageResponse}
 * @property {CheckNotionPageExistsRequest['action']} CHECK_NOTION_PAGE_EXISTS - Request: {@link CheckNotionPageExistsRequest}; Response: {@link CheckNotionPageExistsResponse}
 * @property {SearchNotionRequest['action']} SEARCH_NOTION - Request: {@link SearchNotionRequest}; Response: {@link SearchNotionResponse}
 * @property {StartHighlightRequest['action']} START_HIGHLIGHT - Request: {@link StartHighlightRequest}; Response: {@link StartHighlightResponse}
 * @property {SyncHighlightsRequest['action']} SYNC_HIGHLIGHTS - Request: {@link SyncHighlightsRequest}; Response: {@link SyncHighlightsResponse}
 * @property {UpdateRemoteHighlightsRequest['action']} UPDATE_REMOTE_HIGHLIGHTS - Request: {@link UpdateRemoteHighlightsRequest}; Response: {@link UpdateRemoteHighlightsResponse}
 * @property {UpdateHighlightsRequest['action']} UPDATE_HIGHLIGHTS - Request: {@link UpdateHighlightsRequest}; Response: {@link UpdateHighlightsResponse}
 * @property {ClearHighlightsRequest['action']} CLEAR_HIGHLIGHTS - Request: {@link ClearHighlightsRequest}; Response: {@link ClearHighlightsResponse}
 * @property {ShowToolbarRequest['action']} SHOW_TOOLBAR - Request: {@link ShowToolbarRequest}; Response: {@link ShowToolbarResponse}
 * @property {RemoveHighlightDomRequest['action']} REMOVE_HIGHLIGHT_DOM - Request: {@link RemoveHighlightDomRequest}; Response: {@link RemoveHighlightDomResponse}
 * @property {UserActivateShortcutRequest['action']} USER_ACTIVATE_SHORTCUT - Request: {@link UserActivateShortcutRequest}; Response: {@link UserActivateShortcutResponse}
 * @property {ShowFloatingRailRequest['action']} SHOW_FLOATING_RAIL - Request: {@link ShowFloatingRailRequest}; Response: {@link ShowFloatingRailResponse}
 * @property {ActivateFloatingRailHighlightRequest['action']} ACTIVATE_FLOATING_RAIL_HIGHLIGHT - Request: {@link ActivateFloatingRailHighlightRequest}; Response: {@link ActivateFloatingRailHighlightResponse}
 * @property {MigrationExecuteRequest['action']} MIGRATION_EXECUTE - Request: {@link MigrationExecuteRequest}; Response: {@link MigrationExecuteResponse}
 * @property {MigrationDeleteRequest['action']} MIGRATION_DELETE - Request: {@link MigrationDeleteRequest}; Response: {@link MigrationDeleteResponse}
 * @property {MigrationBatchRequest['action']} MIGRATION_BATCH - Request: {@link MigrationBatchRequest}; Response: {@link MigrationBatchResponse}
 * @property {MigrationBatchDeleteRequest['action']} MIGRATION_BATCH_DELETE - Request: {@link MigrationBatchDeleteRequest}; Response: {@link MigrationBatchDeleteResponse}
 * @property {MigrationGetPendingRequest['action']} MIGRATION_GET_PENDING - Request: {@link MigrationGetPendingRequest}; Response: {@link MigrationGetPendingResponse}
 * @property {MigrationDeleteFailedRequest['action']} MIGRATION_DELETE_FAILED - Request: {@link MigrationDeleteFailedRequest}; Response: {@link MigrationDeleteFailedResponse}
 * @property {OAuthSuccessRequest['action']} OAUTH_SUCCESS - Request: {@link OAuthSuccessRequest}; Response: {@link OAuthSuccessResponse}
 * @property {OAuthFailedRequest['action']} OAUTH_FAILED - Request: {@link OAuthFailedRequest}; Response: {@link OAuthFailedResponse}
 * @property {RefreshOAuthTokenRequest['action']} REFRESH_OAUTH_TOKEN - Request: {@link RefreshOAuthTokenRequest}; Response: {@link RefreshOAuthTokenResponse}
 * @property {AccountSessionUpdatedRequest['action']} ACCOUNT_SESSION_UPDATED - Request: {@link AccountSessionUpdatedRequest}; Response: {@link AccountSessionUpdatedResponse}
 * @property {AccountSessionClearedRequest['action']} ACCOUNT_SESSION_CLEARED - Request: {@link AccountSessionClearedRequest}; Response: {@link AccountSessionClearedResponse}
 * @property {DriveSyncStatusUpdatedRequest['action']} DRIVE_SYNC_STATUS_UPDATED - Request: {@link DriveSyncStatusUpdatedRequest}; Response: {@link DriveSyncStatusUpdatedResponse}
 * @property {DriveSyncManualUploadRequest['action']} DRIVE_SYNC_MANUAL_UPLOAD - Request: {@link DriveSyncManualUploadRequest}; Response: {@link DriveSyncManualUploadResponse}
 * @property {DriveSyncManualDownloadRequest['action']} DRIVE_SYNC_MANUAL_DOWNLOAD - Request: {@link DriveSyncManualDownloadRequest}; Response: {@link DriveSyncManualDownloadResponse}
 * @property {DriveSyncConflictRequest['action']} DRIVE_SYNC_CONFLICT - Request: {@link DriveSyncConflictRequest}; Response: {@link DriveSyncConflictResponse}
 * @property {DriveSyncScheduleUpdatedRequest['action']} DRIVE_SYNC_SCHEDULE_UPDATED - Request: {@link DriveSyncScheduleUpdatedRequest}; Response: {@link DriveSyncScheduleUpdatedResponse}
 * @property {DriveSyncHistoryRestoreRequest['action']} DRIVE_SYNC_HISTORY_RESTORE - Request: {@link DriveSyncHistoryRestoreRequest}; Response: {@link DriveSyncHistoryRestoreResponse}
 * @property {OpenSidePanelRequest['action']} OPEN_SIDE_PANEL - Request: {@link OpenSidePanelRequest}; Response: {@link OpenSidePanelResponse}
 * @property {ExportDebugLogsRequest['action']} EXPORT_DEBUG_LOGS - Request: {@link ExportDebugLogsRequest}; Response: {@link ExportDebugLogsResponse}
 * @property {DevLogSinkRequest['action']} DEV_LOG_SINK - Request: {@link DevLogSinkRequest}; Response: {@link DevLogSinkResponse}
 * @property {DevLogSinkBatchRequest['action']} DEV_LOG_SINK_BATCH - Request: {@link DevLogSinkBatchRequest}; Response: {@link DevLogSinkBatchResponse}
 * @property {PingRequest['action']} PING - Request: {@link PingRequest}; Response: {@link PingResponse}
 * @property {InitBundleRequest['action']} INIT_BUNDLE - Request: {@link InitBundleRequest}; Response: {@link InitBundleResponse}
 * @property {ReplayBufferedEventsRequest['action']} REPLAY_BUFFERED_EVENTS - Request: {@link ReplayBufferedEventsRequest}; Response: {@link ReplayBufferedEventsResponse}
 * @property {ContentBridgeShowFloatingRailRequest['action']} CONTENT_BRIDGE_SHOW_FLOATING_RAIL - Request: {@link ContentBridgeShowFloatingRailRequest}; Response: {@link ContentBridgeShowFloatingRailResponse}
 * @property {ShowToastRequest['action']} SHOW_TOAST - Request: {@link ShowToastRequest}; Response: {@link ShowToastResponse}
 */

/** @type {Readonly<RuntimeActionsRegistry>} */
export const RUNTIME_ACTIONS = Object.freeze({
  ...PAGE_SAVE_ACTIONS,
  ...SAVE_ACTIONS,
  ...HIGHLIGHTER_ACTIONS,
  ...MIGRATION_ACTIONS,
  ...AUTH_ACTIONS,
  ...DRIVE_SYNC_ACTIONS,
  ...PRELOADER_ACTIONS,
  ...CONTENT_BRIDGE_ACTIONS,
  ...BRIDGE_ACTIONS, // NOSONAR - false positive: S1874 analyzer scope drift
  ...DIAGNOSTICS_ACTIONS,
  // 解決 key 衝突：確保 SHOW_FLOATING_RAIL 值為 highlighter 的 'SHOW_FLOATING_RAIL'，
  // 避免被 contentBridge 的 'CONTENT_BRIDGE_SHOW_FLOATING_RAIL' 覆寫。
  SHOW_FLOATING_RAIL: HIGHLIGHTER_ACTIONS.SHOW_FLOATING_RAIL,
});

export { RUNTIME_ERROR_MESSAGES } from '../messages/runtimeErrorMessages.js';
