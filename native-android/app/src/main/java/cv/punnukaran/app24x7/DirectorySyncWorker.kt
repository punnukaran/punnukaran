package cv.punnukaran.app24x7

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import java.util.concurrent.TimeUnit

internal class DirectorySyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result = try {
        DirectoryRepository.initialize(applicationContext)
        // Upload user-created pending records first; never discard them on a failed attempt.
        DirectoryRepository.syncPendingSubmissions()
        // Full directory refresh runs on the six-hour periodic request or explicit foreground refresh.
        if (inputData.getBoolean(KEY_REFRESH_DIRECTORY, false)) {
            DirectoryRepository.refreshDirectoryCache()
        }
        Result.success()
    } catch (_: Exception) {
        Result.retry()
    }

    companion object {
        private const val UNIQUE_WORK = "punnukaran-directory-periodic-sync"
        private const val IMMEDIATE_WORK = "punnukaran-directory-immediate-sync"
        private const val KEY_REFRESH_DIRECTORY = "refresh_directory"

        private fun connectedConstraints() = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()

        fun scheduleNow(context: Context) {
            val request = OneTimeWorkRequestBuilder<DirectorySyncWorker>()
                .setInputData(workDataOf(KEY_REFRESH_DIRECTORY to false))
                .setConstraints(connectedConstraints())
                .setBackoffCriteria(
                    androidx.work.BackoffPolicy.EXPONENTIAL,
                    30,
                    TimeUnit.SECONDS
                )
                .build()
            WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
                IMMEDIATE_WORK,
                ExistingWorkPolicy.KEEP,
                request
            )
        }

        fun schedule(context: Context) {
            val request = PeriodicWorkRequestBuilder<DirectorySyncWorker>(6, TimeUnit.HOURS)
                .setInputData(workDataOf(KEY_REFRESH_DIRECTORY to true))
                .setConstraints(connectedConstraints())
                .setBackoffCriteria(
                    androidx.work.BackoffPolicy.EXPONENTIAL,
                    30,
                    TimeUnit.SECONDS
                )
                .build()
            WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
                UNIQUE_WORK,
                ExistingPeriodicWorkPolicy.UPDATE,
                request
            )
            scheduleNow(context)
        }
    }
}
