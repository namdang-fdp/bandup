// Mail clients read neither CSS variables, oklch() nor SVG: hex values of design/system/tokens.css,
// inline styles, tables and PNG pictures from frontend/public/email.
const color = {
  background: "#fcf9f7",
  card: "#ffffff",
  text: "#351d2d",
  quiet: "#77616f",
  soft: "#f7f2f4",
  border: "#eae2e5",
  primary: "#b5567a",
  deep: "#9b3e63",
};
const body = "Nunito, 'Segoe UI', Helvetica, Arial, sans-serif";
const display = "'Baloo 2', Nunito, 'Segoe UI', Helvetica, Arial, sans-serif";
export type LayoutProps = {
  locale: string;
  origin: string;
  title: string;
  text: string;
  button?: { label: string; url: string };
  /** Label and value pairs, for example when it happened. */
  details: [string, string][];
  note: string;
  links?: { label: string; url: string }[];
  footer: string;
  mascot?: boolean;
};
export function Layout(p: LayoutProps) {
  return (
    <html lang={p.locale}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width" />
        <meta name="color-scheme" content="light only" />
        <title>{p.title}</title>
      </head>
      <body style={{ margin: 0, background: color.background }}>
        {/* The line an inbox shows after the subject. */}
        <div style={{ display: "none", maxHeight: 0, overflow: "hidden" }}>
          {p.text}
        </div>
        <table
          role="presentation"
          width="100%"
          cellPadding={0}
          cellSpacing={0}
          style={{ background: color.background, fontFamily: body }}
        >
          <tbody>
            <tr>
              <td align="center" style={{ padding: "32px 12px" }}>
                <table
                  role="presentation"
                  width="100%"
                  cellPadding={0}
                  cellSpacing={0}
                  style={{
                    maxWidth: 520,
                    background: color.card,
                    border: "1px solid " + color.border,
                    borderRadius: 24,
                    color: color.text,
                  }}
                >
                  <tbody>
                    <tr>
                      <td align="center" style={{ padding: "36px 28px 32px" }}>
                        <img
                          src={p.origin + "/email/logo.png"}
                          alt="BandUp"
                          height={44}
                          style={{ display: "block", border: 0 }}
                        />
                        {p.mascot ? (
                          <img
                            src={p.origin + "/email/bu-hello.png"}
                            alt=""
                            height={140}
                            style={{ display: "block", margin: "20px auto 0" }}
                          />
                        ) : null}
                        <h1
                          style={{
                            margin: "24px 0 12px",
                            font: "800 28px/1.25 " + display,
                          }}
                        >
                          {p.title}
                        </h1>
                        <p
                          style={{
                            margin: 0,
                            maxWidth: 420,
                            fontSize: 17,
                            lineHeight: "26px",
                          }}
                        >
                          {p.text}
                        </p>
                        {p.details.length ? (
                          <table
                            role="presentation"
                            width="100%"
                            cellPadding={0}
                            cellSpacing={0}
                            style={{
                              marginTop: 24,
                              background: color.soft,
                              borderRadius: 14,
                              fontSize: 15,
                              lineHeight: "22px",
                            }}
                          >
                            <tbody>
                              {p.details.map(([label, value]) => (
                                <tr key={label}>
                                  <td
                                    style={{
                                      padding: "10px 16px",
                                      color: color.quiet,
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {label}
                                  </td>
                                  <td
                                    align="right"
                                    style={{
                                      padding: "10px 16px",
                                      fontWeight: 700,
                                    }}
                                  >
                                    {value}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : null}
                        {p.button ? (
                          <a
                            href={p.button.url}
                            style={{
                              display: "inline-block",
                              marginTop: 28,
                              padding: "14px 32px",
                              borderRadius: 16,
                              borderBottom: "4px solid " + color.deep,
                              background: color.primary,
                              color: "#ffffff",
                              fontSize: 17,
                              fontWeight: 800,
                              textDecoration: "none",
                            }}
                          >
                            {p.button.label}
                          </a>
                        ) : null}
                        <p
                          style={{
                            margin: "28px 0 0",
                            paddingTop: 20,
                            borderTop: "1px solid " + color.border,
                            fontSize: 14,
                            lineHeight: "21px",
                            color: color.quiet,
                          }}
                        >
                          {p.note}
                          {p.links?.map(({ label, url }, i) => (
                            <span key={url}>
                              {i ? " · " : <br />}
                              <a href={url} style={{ color: color.deep }}>
                                {label}
                              </a>
                            </span>
                          ))}
                        </p>
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p
                  style={{
                    margin: "20px 0 0",
                    fontSize: 13,
                    lineHeight: "20px",
                    color: color.quiet,
                  }}
                >
                  {p.footer}
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  );
}
