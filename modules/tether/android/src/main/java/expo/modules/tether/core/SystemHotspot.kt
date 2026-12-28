package expo.modules.tether.core

import android.annotation.TargetApi
import android.content.Context
import android.net.TetheringInterface
import android.net.TetheringManager
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.distinctUntilChanged

/** A tethered Wi-Fi interface does not guarantee upstream internet or VPN connectivity. */
@TargetApi(36)
internal fun observeWifiTethering(context: Context): Flow<Boolean> = callbackFlow {
  val manager = checkNotNull(context.getSystemService(TetheringManager::class.java))
  val callback = object : TetheringManager.TetheringEventCallback {
    override fun onTetheredInterfacesChanged(interfaces: Set<TetheringInterface>) {
      trySend(interfaces.any { it.type == TetheringManager.TETHERING_WIFI })
    }
  }
  manager.registerTetheringEventCallback(context.mainExecutor, callback)
  awaitClose { manager.unregisterTetheringEventCallback(callback) }
}.distinctUntilChanged()
