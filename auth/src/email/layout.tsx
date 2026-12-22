export type EmailProps = { subject: string; url?: string; locale: string };
export function Layout({ subject, url, locale }: EmailProps) {
  const en = locale === "en";
  return (
    <html lang={locale}>
      <body style={{ fontFamily: "sans-serif", color: "#14213d" }}>
        <h1>{subject}</h1>
        {url ? <a href={url}>{en ? "Continue" : "Tiếp tục"}</a> : null}
        <p>
          {en
            ? "If you did not request this, contact BandUp support."
            : "Nếu bạn không thực hiện yêu cầu này, hãy liên hệ hỗ trợ BandUp."}
        </p>
      </body>
    </html>
  );
}
