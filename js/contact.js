/* Contact form: sends through Web3Forms when an access key is set in site.config.json,
   otherwise opens the visitor's email app with the message filled in. */
(function () {
    var form = document.getElementById('contactForm');
    if (!form) return;
    var KEY = (document.querySelector('meta[name="web3forms-key"]') || {}).content || '';
    var out = document.getElementById('success');
    function show(type, msg) { out.innerHTML = '<div class="alert alert-' + type + '">' + msg + '</div>'; }
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = function (id) { return (document.getElementById(id).value || '').trim(); };
        var data = { name: v('name'), email: v('email'), subject: v('subject'), message: v('message') };
        if (!data.name || !data.email || !data.message) { show('danger', 'Please fill in your name, email and message.'); return; }
        var btn = document.getElementById('sendMessageButton'); btn.disabled = true;
        if (KEY) {
            fetch('https://api.web3forms.com/submit', {
                method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ access_key: KEY, name: data.name, email: data.email, subject: data.subject || 'Website enquiry', message: data.message })
            }).then(function (r) { return r.json(); }).then(function (j) {
                if (j.success) { show('success', '<strong>Thank you! Your message has been sent.</strong>'); form.reset(); }
                else show('danger', 'Sorry, something went wrong. Please call us or use WhatsApp.');
            }).catch(function () { show('danger', 'Sorry, something went wrong. Please call us or use WhatsApp.'); })
              .finally(function () { btn.disabled = false; });
        } else {
            var body = 'Name: ' + data.name + '\nEmail: ' + data.email + '\n\n' + data.message;
            window.location.href = 'mailto:' + (document.querySelector('meta[name="contact-email"]') || {}).content +
                '?subject=' + encodeURIComponent(data.subject || 'Website enquiry') + '&body=' + encodeURIComponent(body);
            btn.disabled = false;
        }
    });
})();
