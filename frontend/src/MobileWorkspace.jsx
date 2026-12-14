import React, { useEffect, useState } from 'react';
import { Layers, ClipboardCheck, MessageSquare, BarChart3, Download, X } from 'lucide-react';

export default function MobileWorkspace({ page, setPage, role }) {
  const nativeAndroid = navigator.userAgent.includes('KonturAndroid/');
  const [prompt, setPrompt] = useState(null);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const ready = event => { event.preventDefault(); setPrompt(event); };
    const installed = () => { setPrompt(null); setHelp(false); };
    window.addEventListener('beforeinstallprompt', ready);
    window.addEventListener('appinstalled', installed);
    return () => { window.removeEventListener('beforeinstallprompt', ready); window.removeEventListener('appinstalled', installed); };
  }, []);
  const links = [['board','Задачи',Layers],['needs','Ресурсы',ClipboardCheck],
    ...(role !== 'client' ? [['teamchat','Чат',MessageSquare]] : []),['analytics','Сводка',BarChart3]];
  return <>
    <nav className="crew-mobile-nav" aria-label="Мобильное рабочее место">
      {links.map(([id,label,Icon]) => <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}><Icon size={20}/><span>{label}</span></button>)}
      {!nativeAndroid && <button onClick={async () => { if (prompt) { await prompt.prompt(); await prompt.userChoice; setPrompt(null); } else setHelp(true); }}><Download size={20}/><span>Установить</span></button>}
    </nav>
    {help && <div className="crew-install panel" role="dialog" aria-modal="false" aria-label="Установка на телефон"><button className="crew-install-close" aria-label="Закрыть инструкцию" onClick={() => setHelp(false)}><X size={20}/></button><h3>КОНТУР на телефоне</h3><p>Откройте приложение по HTTPS и выберите в меню браузера «Установить приложение» или «Добавить на главный экран». На iPhone команда находится в меню «Поделиться».</p><p>Для работы с сервером нужна сеть. На телефоне используйте адрес сервера: localhost и 127.0.0.1 указывают на сам телефон.</p></div>}
  </>;
}
