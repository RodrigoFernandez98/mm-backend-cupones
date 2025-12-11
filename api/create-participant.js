import fetch from "node-fetch";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Método no permitido" });
  }

  try {
    const { full_name, email, phone, city } = req.body;

    if (!full_name || !email || !phone || !city) {
      return res.status(400).json({ ok: false, message: "Faltan datos" });
    }

    // 1) Generar cupón
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let coupon_code = "";
    for (let i = 0; i < 8; i++) {
      coupon_code += chars[Math.floor(Math.random() * chars.length)];
    }

    // 2) Guardar participante en Base44
    const base44Response = await fetch(
      "https://api.base44.app/entities/Participant",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.BASE44_API_KEY}`,
        },
        body: JSON.stringify({
          full_name,
          email,
          phone,
          city,
          coupon_code,
          validated: false,
        }),
      }
    );

    if (!base44Response.ok) {
      const err = await base44Response.text();
      return res.status(500).json({
        ok: false,
        message: "Error al guardar en Base44",
        error: err,
      });
    }

    // 3) Enviar email con Resend
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Muñoz Marchesi <no-reply@munozmarchesi.com>",
        to: email,
        subject: "Tu cupón para el sorteo",
        html: `
          <h2>¡Gracias por registrarte, ${full_name}!</h2>
          <p>Tu código de cupón es:</p>
          <h1 style="font-size: 32px; color: #003366;">${coupon_code}</h1>
          <p>Presentalo en la sucursal de Alberdi 432 para validarlo.</p>
        `,
      }),
    });

    // 4) Devolver OK al usuario
    return res.status(200).json({
      ok: true,
      coupon_code,
      message: "Participante creado y email enviado",
    });
  } catch (error) {
    return res.status(500).json({ ok: false, message: error.message });
  }
}
