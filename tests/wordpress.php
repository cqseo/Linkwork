<?php
// Offline stubs. No WordPress database, network or site credentials.
define('ABSPATH', __DIR__);
$stored = '';
$cached = false;
$count = 0;
$error = false;
function check_test($ok, $msg) {
    if (!$ok) {
        throw new RuntimeException($msg);
    }
}
function add_action() {}
function add_shortcode() {}
function get_option($key, $default) { return $GLOBALS['stored']; }
function get_transient($key) { return $GLOBALS['cached']; }
function delete_transient($key) { $GLOBALS['cached'] = false; }
function set_transient($key, $data, $seconds) { $GLOBALS['cached'] = $data; }
function get_permalink() { return 'https://supplier.example.org/links/'; }
function wp_parse_url($url) { return parse_url($url); }
function is_singular() { return true; }
function get_the_ID() { return 19; }
function get_queried_object_id() { return 19; }
function is_wp_error($reply) { return false; }
function wp_remote_retrieve_response_code($reply) { return $GLOBALS['error'] ? 503 : 200; }
function wp_remote_retrieve_body($reply) { return $reply; }
function esc_url($url) { return htmlspecialchars($url, ENT_QUOTES); }
function esc_html($content) { return htmlspecialchars($content, ENT_QUOTES); }
function wp_safe_remote_get($url, $args) {
    ++$GLOBALS['count'];
    check_test($url === 'https://linkwork.example.com/api/friends', 'unexpected endpoint');
    check_test($args['redirection'] === 0 && $args['headers']['X-Linkwork-Feed'] === $GLOBALS['key'], 'credential scope');
    $row = array('page' => 'https://www.supplier.example.org/links', 'name' => 'A <script>', 'url' => 'https://example.net/');
    return json_encode(array('links' => array(
        $row,
        array('page' => 'https://other.example.org/links') + $row,
        array('page' => get_permalink() . '?test=1') + $row,
        array('page' => 'https://supplier.example.org/different') + $row,
        array('url' => 'javascript:alert(1)') + $row,
        array('url' => 'https://user:pass@example.org/') + $row
    )));
}
require __DIR__ . '/../wordpress/linkwork-friends.php';
$key = '11111111-2222-3333-4444-555555555555';
$code = 'https://linkwork.example.com#' . $key;
check_test(linkwork_friends_shortcode() === '' && $count === 0, 'disabled by default');
check_test(!linkwork_friends_valid_code('http://linkwork.example.com#' . $key), 'HTTPS required');
check_test(!linkwork_friends_valid_code('https://linkwork.example.com/path#' . $key), 'origin required');
$stored = linkwork_friends_sanitize(linkwork_friends_sanitize(array('code' => $code)));
check_test($stored === $code && linkwork_friends_sanitize(array('code' => '')) === $stored, 'settings');
$html = linkwork_friends_shortcode();
check_test($html === '<ul class="linkwork-friends"><li><a href="https://example.net/" rel="nofollow">A &lt;script&gt;</a></li></ul>', 'page-specific escaped markup');
check_test(linkwork_friends_shortcode() === $html && $count === 1, 'cache');
$cached = false;
$error = true;
check_test(linkwork_friends_shortcode() === '', 'unavailable feed');
check_test(linkwork_friends_sanitize(array('forget' => '1')) === '', 'clear');
echo "WordPress isolated PHP shortcode, cache and origin tests passed\n";
