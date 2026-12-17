self.addEventListener('push', (event) => {
  const data = (() => {
    try {
      return event.data ? event.data.json() : {}
    } catch {
      return { body: event.data ? event.data.text() : '' }
    }
  })()

  const title = data.title || 'LatTwel သတိပေးချက်'
  const options = {
    body: data.body || 'အချိန်သတိပေးချက် ရောက်ရှိပါပြီ။',
    icon: '/learn-crochet-hero.png',
    badge: '/learn-crochet-hero.png',
    tag: data.tag || 'lattwel-reminder',
    data: { url: data.url || '/assistant' },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = (event.notification.data && event.notification.data.url) || '/assistant'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus()
          if ('navigate' in client) return client.navigate(targetUrl)
          return client
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl)
    })
  )
})
