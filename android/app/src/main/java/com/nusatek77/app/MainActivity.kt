package com.nusatek77.app

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val background = Color.rgb(8, 32, 44)
        val accent = Color.rgb(60, 196, 201)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(28, 32, 28, 32)
            setBackgroundColor(background)
        }
        val brand = TextView(this).apply {
            text = "NUSATEK 77"
            textSize = 30f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
        }
        val subtitle = TextView(this).apply {
            text = "Android App Builder"
            textSize = 17f
            setTextColor(accent)
            gravity = Gravity.CENTER
            setPadding(0, 12, 0, 24)
        }
        val description = TextView(this).apply {
            text = "Aplikasi Android pertama Anda siap dikembangkan.\n\nTemplate ini dapat disesuaikan oleh Android App Builder Agent."
            textSize = 15f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(8, 8, 8, 28)
        }
        val button = Button(this).apply {
            text = "Mulai"
            setOnClickListener {
                description.text = "Aplikasi berjalan dengan baik.\n\nVersi 1.0.0 · NUSATEK 77"
            }
        }
        root.addView(brand)
        root.addView(subtitle)
        root.addView(description)
        root.addView(button)
        setContentView(root)
    }
}
