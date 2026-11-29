export function HelpCard() {
  return (
    <section className="panel help-card" aria-labelledby="help-title">
      <div className="panel-heading">
        <h2 id="help-title">玩法</h2>
        <span className="panel-sub">30 秒上手</span>
      </div>
      <ul className="help-list">
        <li>
          <span className="kbd">左键</span>
          <span>翻开格子，数字表示周围 8 格的雷数</span>
        </li>
        <li>
          <span className="kbd">右键</span>
          <span>插旗 → 问号 → 取消，长按格子同样可插旗</span>
        </li>
        <li>
          <span className="kbd">双击</span>
          <span>数字周围旗数正确时，快速展开剩余邻格</span>
        </li>
        <li>
          <span className="kbd">首击</span>
          <span>第一次点击必定安全，并展开一片区域</span>
        </li>
      </ul>
      <p className="help-footnote">键盘：Enter / 空格翻开，F 插旗，C 和弦，方向键移动。</p>
    </section>
  )
}
