# Kiểm thử module `match` (Competition Engine)

Tài liệu này ghi lại module `com.codearena.modules.match` được kiểm thử như thế nào: cách chạy, số coverage đo được, và bảng truy vết từ từng quy tắc nghiệp vụ tới test chứng minh nó (nhánh thành công và nhánh lỗi). Đặc tả gốc: `docs/api-contract.md` mục 7 và 9.2.

## 1. Cách chạy

| Mục đích | Lệnh (từ thư mục gốc repo) |
| :--- | :--- |
| Toàn bộ Backend + JaCoCo + Frontend | `.\scripts\run-tests.ps1` |
| Chỉ module `match` | `cd backend; .\mvnw.cmd test "-Dtest=com.codearena.modules.match.**" "-Dsurefire.failIfNoSpecifiedTests=false"` |
| Báo cáo coverage | `backend/target/site/jacoco/index.html` (mở package `com.codearena.modules.match.*`), số thô ở `jacoco.csv` |

Các test chạy trên H2 ở chế độ PostgreSQL với Flyway thật (`db/migration` + `db/seed`), nên schema là schema `V2`/`V6`; không cần Docker.

## 2. Kết quả đo (18/12/2026, nhánh `test/match-unit-tests`)

`.\scripts\run-tests.ps1`: **ALL AUTOMATED TESTS PASSED**. Backend 684 test, 0 lỗi; module `match` 595 lượt chạy test (tính cả `@ParameterizedTest`, `@RepeatedTest`), 0 lỗi.

JaCoCo, gộp mọi package `com.codearena.modules.match.*` (yêu cầu NFR-10: ≥ 70%):

| Chỉ số | Coverage | Covered / Total |
| :--- | ---: | ---: |
| Instruction | **99.7%** | 9806 / 9832 |
| Branch | **97.5%** | 740 / 759 |
| Line | 99.5% | 1985 / 1995 |
| Method | 99.0% | 566 / 572 |

Phần còn chưa phủ là các nhánh phòng thủ không thể xảy ra qua API (ví dụ một vế của điều kiện guard `IllegalArgumentException`, cảnh báo log khi ELO đổi giữa trận) và setter chỉ dùng để dựng dữ liệu test.

> Hiện build **chưa chặn** khi coverage tụt dưới 70%: `pom.xml` mới chạy goal `jacoco:report`, chưa có `jacoco:check`. Thêm cổng chặn cần sửa `pom.xml` (tệp dùng chung) nên được đề xuất riêng cho nhóm.

## 3. Loại test

| Loại | Cách dựng | Ví dụ |
| :--- | :--- | :--- |
| Unit (hàm thuần) | Không Spring, dữ liệu dựng sẵn (`EngineTestData`, `QueueTestData`, `RoomTestData`, `TurnTestData`) | `MatchArbiterTest`, `TurnRefereeTest`, `EloCalculatorTest`, `EloPairingPolicyTest` |
| Unit (service) | Mockito strict stubs, `Clock` cố định | `MatchFinalizerTest`, `PrivateRoomServiceTest`, `TurnBasedEngineTest` |
| Controller | `@SpringBootTest` + MockMvc, JWT `UserPrincipal` thật | `MatchControllerTest`, `PrivateRoomControllerTest`, `TurnBasedControllerTest` |
| Schema thật | `@DataJpaTest` + Flyway, kiểm tra ràng buộc `CHECK`/`UNIQUE` | `*PersistenceTest`, `TurnBasedFlowPersistenceTest` |
| Đồng thời thật | 2 luồng, transaction commit thật | `EloConcurrentFinishTest`, `PrivateRoomConcurrencyTest` (`@RepeatedTest(3)`) |

## 4. Bảng truy vết quy tắc → test

Cột "Thành công" và "Lỗi / biên" ghi tên phương thức test, tên lớp nằm trong ngoặc khi cần.

### 4.1. Matchmaking Queue — TC-03

| Quy tắc | Thành công | Lỗi / biên |
| :--- | :--- | :--- |
| Cửa sổ ELO `100 + 50·floor(chờ/15s)`, phải nằm trong cửa sổ của **cả hai** | `pairsWhenGapWithinInitialWindow`, `pairsOnceBothWindowsHaveWidened`, `gapExactlyOnTheBoundaryIsPaired` (`EloPairingPolicyTest`) | `doesNotPairWhenGapExceedsWindow`, `usesTheNarrowerWindowOfTheTwoPlayers` |
| Một user chỉ vào một trận; không tự ghép với mình | `eachEntryIsUsedAtMostOnce`, `oldestPlayerIsServedFirstWithClosestEloPartner` | `neverPairsAUserWithThemselves` |
| Ghép cặp và tạo trận trong cùng một transaction, khóa `SKIP LOCKED` | `pairsCompatiblePlayersIntoReadyRankedMatch`, `sweepCreatesReadyMatchRowThatSatisfiesV2Constraints` | `pairingFailurePropagatesSoItsTransactionRollsBack`, `readsTheClockOnlyAfterLockingTheRows` |
| Đang có trận / đang chờ → `409` | `createsSearchingEntryWithEloSnapshotAndThreeMinuteExpiry` | `rejectsWith409WhenUserHasActiveMatch`, `rejectsWith409WhenAlreadySearching`, `concurrentFirstJoinHittingUniqueConstraintBecomes409` |
| Tự hủy sau 3 phút | `expireStaleEntriesMarksLockedRowsExpiredAndPublishesQueueExpired` | `expiryStepExpiresOnlySearchingEntriesThatReachedThreeMinutes`, `searchingPastExpiryIsReportedAsExpired` |
| `leave` idempotent | `cancelsSearchingEntry` | `isIdempotentWhenNotInQueue`, `keepsMatchedEntryUntouched` |

### 4.2. Adaptive Problem Selection — FR-11

| Quy tắc | Thành công | Lỗi / biên |
| :--- | :--- | :--- |
| Đề quanh ELO trung bình của hai người | `isTheAverageOfBothPlayers`, `usesTheInitialWindowWhenItHoldsEnoughProblems` | `roundsAnOddSumDown`, `windowBoundsAreInclusive` |
| Loại đề trong 10 trận gần nhất của **cả hai** | `excludesTheRecentProblemsOfBothPlayers`, `readsTenRecentMatchesOfEachPlayerAndTheWidestWindowAroundTheAverageElo` | `excludedProblemsAreNeverInThePoolAndForceTheWidening` |
| Nới biên có giới hạn, hết đề thì trả rỗng (không lặp vô hạn, không dùng lại đề đã loại) | `widensStepByStepUntilThePoolIsLargeEnough`, `usesASmallPoolAfterTheLastWideningInsteadOfFailing` | `neverWidensBeyondTheLastStep`, `isEmptyRatherThanReusingAnExcludedProblem`, `returnsEmptyWhenEveryProblemInRangeWasPlayedRecently` |
| Chọn ngẫu nhiên có kiểm soát | `drawsTheCandidateAtTheRandomIndex` | `consecutiveDrawsDoNotAlwaysReturnTheSameProblem` |

### 4.3. Vòng đời trận 1vs1 — GĐ-01, GĐ-02

| Quy tắc | Thành công | Lỗi / biên |
| :--- | :--- | :--- |
| Chỉ chuyển trạng thái hợp lệ, sai → `409` | `onlyTheContractTransitionsAreAllowed` (`MatchLifecycleStateMachineTest`) | `startingTwiceIsAnInvalidTransition`, `finishingBeforeTheStartIsAnInvalidTransition`, `aPlayerIsNeverMatchedAgainstThemselves` |
| Ready Check 15 giây | `secondPlayerReadyStartsTheMatchWithTheServerClock` | `readyAfterTheDeadlineIsAConflict`, `expiredReadyCheckIsCancelledWithoutEloChange`, `noProblemAvailableCancelsTheMatchInsteadOfStartingIt` |
| Mốc thời gian lưu trong DB, restart không làm trận đứng | `expiredReadyChecksAreFoundAndCancelledIntoAValidRow` | `afterARestartEveryPlayerGetsAFreshGracePeriod` |
| Rớt mạng > 3 phút → thua | `settleForfeitsAPlayerSilentForMoreThanThreeMinutes`, `aPassedDisconnectDeadlineForfeitsThatPlayer` | `heartbeatMovesTheDisconnectDeadlineAndNeverGoesBack`, `exactlyTheSameDeadlineIsADraw` |
| Rời tab > 30 giây → thua | `tabLeaveDeadlineForfeitsPlayerB` | `tabLeaveDeadlineIsThirtySecondsAndRepeatedLeaveKeepsTheFirstInstant`, `returningToTheTabClearsTheTabDeadline` |
| Hết giờ không ai AC → Hòa | `noAcceptedAtTheEndIsADraw` | `aLastSecondSubmissionJudgedAfterTheEndStillWins`, `submittingAfterTheEndIsAConflict` |
| GĐ-02: thắng theo `submitted_at`, cùng thời điểm thì id nhỏ hơn; chờ bài nộp sớm hơn đang chấm tối đa 15 giây | `earlierSubmittedAcceptedWinsEvenIfJudgedLater`, `theAwaitedSubmissionWinsIfItTurnsOutAccepted`, `anEarlierSubmissionComesFirstWhateverItsId` (`MatchSubmissionRecordTest`) | `sameSubmissionInstantIsBrokenByTheLowestId`, `theSameInstantIsBrokenByTheLowerId`, `stopsWaitingFifteenSecondsAfterTheAcceptedVerdict` |
| Nhiều sự kiện kết thúc cùng lúc chỉ chốt **một lần** | `anAcceptedResultTakesPrecedenceOverAForfeit`, `adminFinishTwiceFinishesOnlyOnce` | `twoSimultaneousFinishesApplyTheEloExactlyOnce` (`EloConcurrentFinishTest`), `settleIsANoOpOnACompletedOrMissingMatch` |
| Nhận kết quả chấm qua `MatchSubmissionGateway` | `playerOfARunningMatchMaySubmitItsProblem`, `verdictTriggersASettlement` | `outsiderIsForbiddenAndUnknownMatchIsNotFound`, `callbacksNeverThrowBackIntoTheSubmissionModule` |
| Không gửi mã nguồn/verdict của đối thủ | `newSubmissionIsAnnouncedWithTheSubmitterCountOnly` | `submittableCheckDoesNotLeakAMatchWithoutProblem` |

### 4.4. ELO & Idempotency — TC-04, TC-05, NFR-06

| Quy tắc | Thành công | Lỗi / biên |
| :--- | :--- | :--- |
| Công thức (K = 32, làm tròn riêng từng người) | `equalRatingsMoveBySixteenAsInTc04`, `tc04RatingsOf1200And1230GiveSeventeenToTheUnderdog` | `roundedDeltasNeverDifferByMoreThanOne`, `ratingNeverGoesBelowZeroAndTheDeltaIsWhatReallyChanged` |
| Một transaction: khóa trận → cập nhật `users` → 2 dòng `elo_history` → `elo_applied` | `rankedWinUpdatesUsersHistoryAndMatchInTheSameTransaction`, `winnerAndLoserGetTheContractExampleInOneUnitOfWork` | `aMissingPlayerAbortsTheSettlement`, `eloSettlementRefusesToRunOutsideTheFinishTransaction` |
| Lần chốt thứ hai → `400 "Match already completed"` | `adminFinishReturnsTheContractShape` | `secondFinishIs400AndChangesNothing`, `adminFinishOfACompletedMatchIs400MatchAlreadyCompleted`, `eloAppliedFlagStopsASecondSettlement`, `uniqueConstraintOfEloHistoryIsTheLastLineOfDefence` |
| Retry ≤ 3 lần, chỉ lỗi CSDL tạm thời | `deadlockIsRetriedInANewTransactionWithAGrowingPause`, `temporarySqlStatesAreRecognisedEvenWhenWrapped`, `aLostConnectionThatCanBeRecoveredIsRetried` | `givesUpAfterThreeRetriesAndRethrowsTheLastFailure`, `alreadyCompletedIsNeverRetried`, `aConstraintViolationWrappedByTheCommitIsNeverRetried` |
| Phát STOMP sau commit | `settleFinishesWithTheFirstAcceptedAndBroadcastsAfterCommit` | `aFailedPushNeverBubblesUp`, `withoutBrokerTheMessageIsOnlyLogged` |
| Unranked / Practice không đổi ELO | `rankedMatchAppliesEloInTheSameTransactionAndBroadcastsTheChanges` | `unrankedMatchNeverAppliesElo`, `unrankedMatchLeavesUsersAndHistoryUntouched` |

### 4.5. Private Room — TC-07, CR-01

| Quy tắc | Thành công | Lỗi / biên |
| :--- | :--- | :--- |
| Mã 6 ký tự `SecureRandom`, bỏ ký tự dễ nhầm, trùng thì sinh lại | `codesAreSixCharactersOfTheAlphabet`, `createsAWaitingRoomWithAFreshCodeAndTheRequestedSettings` | `alphabetHasNoLookAlikeCharacters`, `codeTakenBetweenCheckAndInsertIsConflict`, `givesUpAfterTenCollisionsInARow` |
| Rate-limit dò mã: 5 lần sai/phút/user, 20/phút/IP → `429` | `retryAfterCountsFromTheOldestMissInTheWindowAndTheBlockLiftsWhenItLeaves` | `fiveMissesAreAllowedTheSixthRequestIsTooManyRequests`, `tooManyGuessesIs429WithRetryAfter`, `overTheGuessLimitIsTooManyRequestsBeforeAnyLock` |
| Join: mã sai `404`, bị kick `403`, host tự join `400`, phòng đầy `409` | `guestJoinsAndThePlayerJoinedMessageCarriesTheirDisplayName` | `unknownCodeIsNotFoundAndCountsAsAGuess`, `kickedUserIsForbidden`, `hostJoiningOwnRoomIsBadRequest`, `fullRoomIsConflict` |
| Ranked chỉ khi **cả hai** đồng ý; đổi cài đặt thì xóa xác nhận cũ | `bothConsentsMakeTheRoomRankedAndResetReadiness` | `removingTheGuestResetsTheLobbyButKeepsTheHostConsent`, `consentAfterTheStartIsConflict` |
| Phòng READY khi cả hai sẵn sàng | `roomIsReadyOnlyWhenBothPlayersAreReady` | `aReadyGuestAloneLeavesTheRoomWaiting`, `readyWithoutGuestIsConflict` |
| Tự dọn phòng rảnh 15 phút | `roomIdleForFifteenMinutesIsClosedWithRoomExpired`, `idleQueryOnlyListsOpenRoomsPastTheCutoffAndExpiryClosesThem` | `roomActiveSinceTheSweepListedItIsLeftOpen`, `oneFailingRoomDoesNotStopTheOthers` |
| `start` tạo trận và dùng lại State Machine | `hostStartsAReadyRoomIntoAnInProgressPrivateRoomMatch`, `fullRankedFlowFromCreateToStartPersistsValidRows` | `noEligibleProblemIsConflictAndTheRoomStaysReady`, `aHostWithAnActiveMatchBlocksTheStart`, `aPlayerMissingFromTheDirectoryStopsTheStartWithoutCreatingAMatch` |
| Hai yêu cầu đồng thời không phá ràng buộc | `twoGuestsJoiningTheSameRoomAtOnceLetsExactlyOneIn` | `creatingARoomWhileJoiningTheQueuePutsTheUserInOnlyOneOfThem`, `joiningTwoRoomsAtOnceJoinsOnlyOne` |

### 4.6. Turn-based — FR-12, GĐ-04, SC-03

| Quy tắc | Thành công | Lỗi / biên |
| :--- | :--- | :--- |
| Random lượt đầu, 10 phút/lượt lưu trong DB | `coinFlipForAOpensTurnOneOfAForTenMinutes`, `theProductionCoinFlipPicksOneOfThePlayers` | `aTurnWithoutSubmissionIsSkippedAtItsStoredDeadline`, `lateSweepClosesAtTheDeadlineButGivesTheNextPlayerAFullTurnFromNow` |
| AC trong lượt mình → thắng ngay; khác AC → chuyển lượt | `acceptedInOwnTurnWinsAndClosesTheTurnAsSubmitted`, `aVerdictArrivingAfterTheDeadlineStillWinsWhenSubmittedInTime` | `aJudgedWrongAnswerEndsTheTurnAtOnce`, `aSubmissionStillJudgedAtTheDeadlineIsWaitedForFifteenSecondsThenTheTurnIsSubmitted` |
| Bỏ 2 lượt liên tiếp của chính mình → thua | `secondOwnSkipInARowLoses`, `playerBLosesTheSameWay` | `contractExampleOneSkipOfAThenBContinues`, `submittingAfterTheOpponentSkippedIsNoDraw` |
| Cả hai cùng bỏ lượt → Hòa | `bothPlayersSkippingTheirLatestTurnIsADraw`, `bothPlayersSkippingIsADrawWithNoActiveTurnLeft` | `bothSkippedAlsoAppliesLaterInTheMatch` |
| Hết 6 lượt không AC → Hòa | `sixthTurnWithoutAcceptedEndsInADraw` | `sixthTurnRunningOutIsADrawToo`, `sixthTurnAcceptedStillWins` |
| Server từ chối nộp sai lượt `409` | `thePlayerOfTheTurnMaySubmitBeforeTheDeadline` | `theOtherPlayerIsRefusedWith409`, `oneSubmissionPerTurn`, `theTurnIsOverAtItsDeadlineEvenBeforeTheSweepClosesIt`, `wrongTurnIsAConflictFromTheTurnEngine` |
| Lượt chỉ đóng/mở một lần dưới khóa `matches` | `wrongAnswerThenSkipThenAcceptedPlaysAWholeMatch` | `schemaRefusesTwoTurnsWithTheSameNumber`, `previewDecidesWithoutWritingAnything` |
| `GET /api/matches/{id}/turns` | `returnsTheContractExampleShape` | `outsiderIs403`, `matchThatIsNotTurnBasedIs400` |

Phần giao diện (Task #30) có test riêng ở `frontend/src/features/turn-based/`.

### 4.7. Máy chấm `go-judge`

| Quy tắc | Thành công | Lỗi / biên |
| :--- | :--- | :--- |
| `SYSTEM_ERROR` không thắng, không thua, được nộp lại | `aSystemErrorLetsThePlayerSubmitAgainWithinTheTurn`, `aSystemErrorDoesNotUseUpTheTurn` | `systemErrorIsNeitherAWinNorABlocker`, `aSystemErrorBeforeTheAcceptedIsNotDecisive`, `onlyACompletedAcceptedVerdictCountsAsAccepted` |

## 5. Giới hạn đã biết

- **Đồng thời trên PostgreSQL thật:** các test đồng thời chạy trên H2 (khóa dòng thật, `LOCK_TIMEOUT` riêng). Chưa có test trên PostgreSQL thật vì cần thêm Testcontainers vào `pom.xml`.
- **STOMP:** backend chưa cấu hình broker, nên test chỉ kiểm tra sự kiện được phát đúng nội dung và đúng thời điểm (sau commit), không kiểm tra việc client nhận được.
- **Tích hợp submission:** module `submission` hiện từ chối bài có `matchId`; đường nộp bài trong trận được kiểm tra qua `MatchSubmissionGateway` với dữ liệu giả lập.
