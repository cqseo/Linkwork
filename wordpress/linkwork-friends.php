<?php
/**
 * Plugin Name: Linkwork 友链
 * Description: 在「设置 → 阅读」填入项目连接码，在指定页面加入 [linkwork_friends] 短代码。仅显示已授权的链接。
 * Version: 0.11.0
 * Requires PHP: 7.4
 */

defined('ABSPATH') || exit;

function linkwork_friends_valid_code($code) {
    return is_string($code) && preg_match(
        '~^https://(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+#[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$~D',
        $code
    );
}

function linkwork_friends_sanitize($value) {
    // WordPress can sanitize a new option twice, including the first pass's string.
    if (is_string($value) && ($value === '' || linkwork_friends_valid_code($value))) {
        return $value;
    }
    $previous = get_option('linkwork_friends_code', '');
    if (!empty($value['forget'])) {
        delete_transient('lw_links_' . md5($previous));
        return '';
    }
    $code = is_string($value['code'] ?? null) ? trim($value['code']) : '';
    if ($code === '') {
        return $previous;
    }
    if (!linkwork_friends_valid_code($code)) {
        add_settings_error('linkwork_friends_code', 'bad_code', '请从 Linkwork 复制完整的 HTTPS 连接码。');
        return $previous;
    }
    delete_transient('lw_links_' . md5($previous));
    return $code;
}

function linkwork_friends_settings() {
    register_setting('reading', 'linkwork_friends_code', array('sanitize_callback' => 'linkwork_friends_sanitize'));
    add_settings_field('linkwork_friends_code', 'Linkwork 友链', 'linkwork_friends_field', 'reading');
}
add_action('admin_init', 'linkwork_friends_settings');

function linkwork_friends_field() {
    $connected = (bool) get_option('linkwork_friends_code', '');
    ?>
    <label>项目连接码
        <input type="password" class="regular-text" autocomplete="new-password" name="linkwork_friends_code[code]" value="">
    </label>
    <?php if ($connected) : ?>
        <label><input type="checkbox" name="linkwork_friends_code[forget]" value="1"> 清除连接码</label>
    <?php endif; ?>
    <p class="description"><?php echo $connected ? '已保存。留空可保留现有连接。' : '尚未连接。请粘贴工作台生成的连接码。'; ?>
        在我方展示页插入 <code>[linkwork_friends]</code>。每 5 分钟刷新一次，若使用整页缓存请一并清理。
    </p>
    <?php
}

function linkwork_friends_page_key($url) {
    if (!is_string($url) || preg_match('~[\s\\\\]~', $url)) {
        return '';
    }
    $p = wp_parse_url($url);
    if (empty($p['host']) || empty($p['scheme']) || !in_array($p['scheme'], array('http', 'https'), true)
        || isset($p['user']) || isset($p['pass']) || isset($p['port'])) {
        return '';
    }
    $host = preg_replace('/^www\./', '', strtolower($p['host']));
    return $p['scheme'] . '://' . $host . rtrim($p['path'] ?? '', '/') . (isset($p['query']) ? '?' . $p['query'] : '');
}

function linkwork_friends_rows($code) {
    $cache = 'lw_links_' . md5($code);
    $links = get_transient($cache);
    if (is_array($links)) {
        return $links;
    }
    list($origin, $key) = explode('#', $code, 2);
    $reply = wp_safe_remote_get($origin . '/api/friends', array(
        'timeout' => 4,
        'redirection' => 0,
        'limit_response_size' => 524288,
        'headers' => array('X-Linkwork-Feed' => $key, 'Accept' => 'application/json'),
    ));
    $data = !is_wp_error($reply) && wp_remote_retrieve_response_code($reply) === 200
        ? json_decode(wp_remote_retrieve_body($reply), true) : null;
    if (!isset($data['links']) || !is_array($data['links'])) {
        set_transient($cache, array(), 30);
        return array();
    }
    $links = array_slice($data['links'], 0, 50);
    set_transient($cache, $links, 300);
    return $links;
}

function linkwork_friends_shortcode() {
    if (!is_singular() || !get_the_ID() || get_queried_object_id() !== get_the_ID()) {
        return '';
    }
    $code = get_option('linkwork_friends_code', '');
    $page = linkwork_friends_page_key(get_permalink());
    if (!$page || !linkwork_friends_valid_code($code)) {
        return '';
    }
    $items = '';
    foreach (linkwork_friends_rows($code) as $link) {
        if (!is_string($link['name'] ?? null) || !linkwork_friends_page_key($link['url'] ?? null)
            || linkwork_friends_page_key($link['page'] ?? null) !== $page) {
            continue;
        }
        $url = esc_url($link['url'], array('http', 'https'));
        if ($url !== '') {
            $items .= '<li><a href="' . $url . '" rel="nofollow">' . esc_html($link['name']) . '</a></li>';
        }
    }
    return $items === '' ? '' : '<ul class="linkwork-friends">' . $items . '</ul>';
}
add_shortcode('linkwork_friends', 'linkwork_friends_shortcode');
