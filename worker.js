export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Método no permitido" }), {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    try {
      const body = await request.json();
      const { lyrics, region, genre, subgenre, tracks = [] } = body;

      if (!lyrics || !lyrics.trim()) {
        return new Response(JSON.stringify({ error: "La letra está vacía" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const trackNotes = tracks
        .filter(t => !t.muted && (t.command || t.solo))
        .map(t => `${t.name}${t.solo ? " (SOLO)" : ""}: ${t.command || "destacado"}`)
        .join("; ");

      const stylePrompt = [
        `Región: ${region || "Global"}`,
        `Género: ${genre || "Balada"}`,
        `Subestilo: ${subgenre || "Balada romántica"}`,
        "Cantar estrictamente la letra proporcionada sin alterar, resumir ni reescribir palabras.",
        "Generar voz principal, arreglos instrumentales reales y mezcla equilibrada.",
        trackNotes ? `Indicaciones por canal: ${trackNotes}` : ""
      ].filter(Boolean).join(". ");

      const apiResponse = await fetch(env.MUSIC_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${env.MUSIC_API_KEY}`
        },
        body: JSON.stringify({
          prompt: stylePrompt,
          lyrics: lyrics,
          custom_lyrics: true,
          instrumental: false
        })
      });

      if (!apiResponse.ok) {
        const errText = await apiResponse.text();
        return new Response(JSON.stringify({
          error: "Error en el proveedor musical",
          details: errText
        }), {
          status: apiResponse.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const providerData = await apiResponse.json();
      const audioUrl = providerData.audioUrl || providerData.audio_url || providerData.url || null;

      return new Response(JSON.stringify({
        ok: true,
        audioUrl,
        preservedLyrics: true,
        raw: providerData
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });

    } catch (err) {
      return new Response(JSON.stringify({
        error: "Fallo interno en el worker",
        message: err.message
      }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
  }
};
