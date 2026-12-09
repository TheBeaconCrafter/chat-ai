package de.gwdg.chatai.data

import kotlinx.serialization.json.JsonElement

data class Limit(val usage: Double, val limit: Double) {
    val fraction: Float get() = if (limit > 0) (usage / limit).toFloat().coerceIn(0f, 1f) else 0f
}

/** A euro amount: cents always shown ("0.70€"), whole amounts without them ("10€"). */
fun formatEuro(value: Double, locale: java.util.Locale = java.util.Locale.getDefault()): String {
    val cents = Math.round(value * 100)
    val digits = if (cents % 100 == 0L) 0 else 2
    val fmt = java.text.NumberFormat.getNumberInstance(locale).apply {
        minimumFractionDigits = digits; maximumFractionDigits = digits
    }
    return fmt.format(cents / 100.0) + "€"
}

/** The parts of `/user` the app shows: name, organisation and the monthly budgets. */
data class UserInfo(
    val name: String,
    val email: String?,
    val organization: String?,
    /** scope ("all", "external", "internal") → (personal, organisation) */
    val limits: Map<String, Pair<Limit?, Limit?>>,
) {
    val initials: String
        get() = name.split(' ', '.', '_').filter { it.isNotBlank() }.take(2).joinToString("") { it.first().uppercase() }.ifEmpty { "?" }

    companion object {
        private fun limit(el: JsonElement?): Limit? {
            val usage = el["monthly_usage"].num() ?: return null
            val max = el["monthly_limit"].num() ?: return null
            return Limit(usage, max)
        }

        private fun pair(el: JsonElement?): Pair<Limit?, Limit?>? {
            el ?: return null
            val p = limit(el["user"]); val o = limit(el["org"])
            return if (p == null && o == null) null else p to o
        }

        fun parse(json: JsonElement): UserInfo {
            val first = json["firstname"].str().orEmpty()
            val last = json["lastname"].str().orEmpty()
            val name = "$first $last".trim().ifEmpty { json["username"].str() ?: json["email"].str() ?: "User" }
            val limits = buildMap {
                pair(json["limits"])?.let { put("all", it) }
                pair(json["external"]["limits"])?.let { put("external", it) }
                pair(json["internal"]["limits"])?.let { put("internal", it) }
            }
            return UserInfo(name, json["email"].str(), json["organization"].str(), limits)
        }
    }
}
